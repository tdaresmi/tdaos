'use strict';
/* ---------- helpers & storage ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/* Move data saved under the previous name (NOVA OS). */
try {
  for (const k of ['settings', 'fs', 'notes']) {
    const old = localStorage.getItem('nova.' + k);
    if (old === null) continue;
    if (localStorage.getItem('tda.' + k) === null) localStorage.setItem('tda.' + k, old.replace('"Nova User"', '"TDA User"').replace('Welcome to NOVA OS', 'Welcome to TDA OS'));
    localStorage.removeItem('nova.' + k);
  }
} catch { /* storage unavailable */ }
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('tda.' + k)) ?? d; } catch { return d; } };
let warned = false;
const save = (k, v) => { try { localStorage.setItem('tda.' + k, JSON.stringify(v)); warned = false; } catch { if (!warned) notify('Could not save: browser storage is unavailable or full. Changes may be lost.'); warned = true; } };
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
/* Keep only strings and folders from stored data. */
const cleanTree = o => Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== '__proto__' && (typeof v === 'string' || isObj(v))).map(([k, v]) => [k, typeof v === 'string' ? v : cleanTree(v)]));

const defaults = { theme: 'dark', wall: 0, accent: '#4f8cff', motion: true, large: false, name: 'TDA User', volume: 60, bright: 100 };
const stored = load('settings', {});
const num = (v, lo, hi, d) => Number.isFinite(v) && v >= lo && v <= hi ? v : d;
const settings = {
  theme: stored?.theme === 'light' ? 'light' : 'dark', wall: [0, 1, 2, 3].includes(stored?.wall) ? stored.wall : 0,
  accent: /^#[0-9a-f]{6}$/i.test(stored?.accent) ? stored.accent : defaults.accent,
  motion: stored?.motion !== false, large: stored?.large === true,
  name: (typeof stored?.name === 'string' && stored.name.trim().slice(0, 30)) || defaults.name,
  volume: num(stored?.volume, 0, 100, 60), bright: num(stored?.bright, 30, 100, 100)
};
let guest = false;
const user = () => guest ? 'Guest' : settings.name;
let fs = load('fs', { Desktop: { 'Welcome.txt': 'Welcome to TDA OS. Right-click the desktop for more options.' }, Documents: {}, Pictures: {} });
fs = isObj(fs) ? cleanTree(fs) : { Desktop: {}, Documents: {}, Pictures: {} };
let notes = load('notes', []);
notes = Array.isArray(notes) ? notes.filter(n => Number.isFinite(n?.id) && typeof n.text === 'string') : [];
const alerts = [];
const started = Date.now();

const paths = {
  tda: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  files: 'M3 6h6l2 2h10v11H3z', browser: 'M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  terminal: 'M3 4h18v16H3zM7 9l3 3-3 3M13 15h4', settings: 'M4 7h10M18 7h2M14 4v6M4 17h2M10 17h10M10 14v6',
  notes: 'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5', calc: 'M5 3h14v18H5zM8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 16h0',
  store: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', monitor: 'M3 12h4l3-8 4 16 3-8h4',
  file: 'M6 3h8l4 4v14H6zM14 3v5h4', bell: 'M6 9a6 6 0 0112 0c0 7 3 7 3 8H3c0-1 3-1 3-8M10 21h4', quick: 'M5 9a10 10 0 0114 0M8 13a6 6 0 018 0M12 18h0'
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]}"/></svg>`;

function notify(msg) {
  alerts.unshift({ msg, at: new Date().toLocaleTimeString() });
  const t = document.createElement('div'); t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 3000);
}
function beep() {
  try {
    const a = beep.a ||= new AudioContext(), o = a.createOscillator(), g = a.createGain();
    g.gain.value = settings.volume / 600; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .12);
  } catch { /* audio not supported */ }
}
/* Pass value === null for a yes/no confirmation. Resolves null on cancel. */
function ask(title, value = '') {
  const m = $('#modal');
  if (m.open) return Promise.resolve(null);
  return new Promise(done => {
    m.innerHTML = `<form method="dialog"><b id="ask">${esc(title)}</b>${value === null ? '' : `<input aria-labelledby="ask" value="${esc(value)}" maxlength="60">`}<div class="row"><button value="ok">OK</button><button type="button">Cancel</button></div></form>`;
    m.returnValue = '';
    m.onclose = () => done(m.returnValue !== 'ok' ? null : value === null ? true : $('input', m).value.trim());
    $('[type=button]', m).onclick = () => m.close();
    m.showModal();
    $('input', m)?.select();
  });
}
function apply() {
  const r = document.documentElement;
  Object.assign(r.dataset, { theme: settings.theme, wall: settings.wall });
  r.style.setProperty('--accent', settings.accent);
  r.classList.toggle('nomotion', !settings.motion);
  r.classList.toggle('large', settings.large);
  $('#dim').style.opacity = (100 - settings.bright) / 140;
  save('settings', settings);
  document.dispatchEvent(new Event('settings'));
}

/* ---------- virtual file system ---------- */
const dir = p => p.reduce((d, k) => isObj(d) && Object.hasOwn(d, k) ? d[k] : undefined, fs);
const fsChanged = () => { save('fs', fs); renderDesktop(); document.dispatchEvent(new Event('fs')); };
function validName(name, folder) {
  if (!name) return false;
  if (name.length > 60 || /[\/\\\x00-\x1f]/.test(name) || ['.', '..', '__proto__'].includes(name)) return notify('That name is not allowed.'), false;
  if (Object.hasOwn(folder, name)) return notify('That name already exists here.'), false;
  return true;
}
async function newItem(path, isFolder) {
  const name = await ask(isFolder ? 'New folder name' : 'New file name', isFolder ? 'New folder' : 'Untitled.txt');
  const folder = dir(path);
  if (isObj(folder) && validName(name, folder)) { folder[name] = isFolder ? {} : ''; fsChanged(); }
}

/* ---------- applications ---------- */
const APPS = {
  files: { name: 'File Manager', run(body, arg) {
    let path = [], file = null, list = false, query = '';
    const find = (d, p) => Object.entries(d).flatMap(([n, v]) => [
      ...(n.toLowerCase().includes(query.toLowerCase()) ? [{ n, v, p }] : []),
      ...(typeof v === 'object' ? find(v, [...p, n]) : [])]);
    function draw() {
      while (!isObj(dir(path))) path.pop();
      if (file !== null && typeof dir(path)[file] !== 'string') file = null;
      if (file !== null) {
        if ($('textarea', body)?.value === dir(path)[file] && $('.editor b', body).textContent === file) return;
        body.innerHTML = `<div class="editor"><div class="row"><button>Back</button><b>${esc(file)}</b><span class="muted">Saves automatically</span></div><textarea aria-label="File contents">${esc(dir(path)[file])}</textarea></div>`;
        $('button', body).onclick = () => { file = null; draw(); };
        $('textarea', body).oninput = e => { dir(path)[file] = e.target.value; save('fs', fs); };
        return;
      }
      body.innerHTML = `<div class="row"><button data-a="up">Up</button><b>/${esc(path.join('/'))}</b></div><div class="row"><input placeholder="Search all files" value="${esc(query)}"><button data-a="folder">New folder</button><button data-a="file">New file</button><button data-a="view">${list ? 'Grid view' : 'List view'}</button></div><section></section>`;
      $('[data-a=up]', body).onclick = () => { path.pop(); query = ''; draw(); };
      $('[data-a=folder]', body).onclick = () => newItem(path, true);
      $('[data-a=file]', body).onclick = () => newItem(path, false);
      $('[data-a=view]', body).onclick = () => { list = !list; draw(); };
      $('input', body).oninput = e => { query = e.target.value; items(); };
      items();
    }
    function items() {
      const box = $('section', body);
      const all = query ? find(fs, []) : Object.entries(dir(path)).map(([n, v]) => ({ n, v, p: path }));
      box.className = list ? 'list' : 'grid';
      box.innerHTML = all.length ? '' : `<p class="empty">${query ? 'No matches.' : 'This folder is empty. Create a file or folder.'}</p>`;
      all.forEach(({ n, v, p }) => {
        const row = document.createElement('div'), isDir = typeof v === 'object';
        row.innerHTML = `<button class="${list ? 'open' : 'icon'}">${icon(isDir ? 'files' : 'file')}<span>${esc(n)}</span></button><button>Rename</button><button>Delete</button>`;
        if (!list) row.style.textAlign = 'center';
        const [open, ren, del] = $$('button', row);
        open.onclick = () => { path = isDir ? [...p, n] : [...p]; file = isDir ? null : n; query = ''; draw(); };
        ren.onclick = async () => {
          const next = await ask('Rename to', n), d = dir(p);
          if (next !== n && validName(next, d)) { d[next] = d[n]; delete d[n]; fsChanged(); }
        };
        del.onclick = async () => { if (await ask(`Delete "${n}"?`, null)) { delete dir(p)[n]; fsChanged(); } };
        box.append(row);
      });
    }
    const show = a => { if (a) { path = [...a.path]; file = a.file ?? null; query = ''; draw(); } };
    document.addEventListener('fs', draw); draw(); show(arg);
    return { show, stop: () => document.removeEventListener('fs', draw) };
  } },

  browser: { name: 'TDA Browser', run(body) {
    const history = ['tda://home']; let i = 0;
    body.innerHTML = `<form class="row"><button type="button" data-a="back">Back</button><button type="button" data-a="fwd">Forward</button><button type="button" data-a="home">Home</button><input aria-label="Address" placeholder="Search or enter address"><button>Go</button></form><section style="height:100%"></section>`;
    const input = $('input', body), view = $('section', body);
    const go = u => { history.splice(i + 1); history.push(u); i++; draw(); };
    const parse = t => {
      if (t.startsWith('tda://')) return t;
      if (/^(https?:\/\/\S+|[\w-]+(\.[\w-]+)+(:\d+)?([/?#]\S*)?)$/i.test(t)) {
        try { const u = new URL(/^https?:/i.test(t) ? t : 'https://' + t); if (!u.username && !u.password) return u.href; } catch { /* search instead */ }
      }
      return 'tda://search?q=' + encodeURIComponent(t);
    };
    function draw() {
      const url = history[i]; input.value = url;
      $('[data-a=back]', body).disabled = !i; $('[data-a=fwd]', body).disabled = i === history.length - 1;
      if (/^https?:/i.test(url)) {
        view.innerHTML = `<p class="row muted">Some sites block embedding. <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">Open in a new tab</a></p><iframe title="Web page" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer" src="${esc(url)}"></iframe>`;
        return;
      }
      if (url.startsWith('tda://search')) {
        const q = new URLSearchParams(url.split('?')[1]).get('q') || '';
        const hits = Object.entries(APPS).filter(([, a]) => a.name.toLowerCase().includes(q.toLowerCase()));
        view.innerHTML = `<h2>Results for “${esc(q)}”</h2><p>${hits.length ? '' : '<span class="muted">No TDA apps match.</span>'}</p><p style="margin-top:12px"><a href="https://duckduckgo.com/?q=${encodeURIComponent(q)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">Search the web in a new tab</a></p>`;
        hits.forEach(([id, a]) => { const b = document.createElement('button'); b.textContent = 'Open ' + a.name; b.onclick = () => openApp(id); $('p', view).append(b); });
      } else if (url === 'tda://about') {
        view.innerHTML = '<h2>About TDA Browser</h2><p>A lightweight browser built into TDA OS.</p>';
      } else {
        view.innerHTML = url === 'tda://home' ? '<div class="empty">' + icon('tda') + '<h2>TDA Browser</h2><p>Type a search or address above.</p><p><button>About this browser</button></p></div>' : '<p class="empty">Page not found. Select Home to start again.</p>';
        const b = $('button', view); if (b) b.onclick = () => go('tda://about');
      }
    }
    $('form', body).onsubmit = e => { e.preventDefault(); const t = input.value.trim(); if (t) go(parse(t)); };
    $('[data-a=back]', body).onclick = () => { i--; draw(); };
    $('[data-a=fwd]', body).onclick = () => { i++; draw(); };
    $('[data-a=home]', body).onclick = () => go('tda://home');
    draw();
  } },

  terminal: { name: 'Terminal', run(body) {
    body.classList.add('term');
    body.innerHTML = '<div>TDA OS terminal. Type "help".</div><form><span>tda$</span><input aria-label="Command" autocomplete="off" spellcheck="false"></form>';
    const out = $('div', body), input = $('input', body), past = []; let at = 0;
    const commands = {
      help: () => 'help, clear, date, time, about, echo <text>, ls [folder]',
      date: () => new Date().toDateString(),
      time: () => new Date().toLocaleTimeString(),
      echo: a => a,
      about: () => `TDA OS 1.0\nUser: ${user()}\nTheme: ${settings.theme}\nDisplay: ${innerWidth}x${innerHeight}\nSession: ${Math.floor((Date.now() - started) / 60000)} min`,
      ls: a => { const d = dir(a.split('/').filter(Boolean)); return typeof d === 'object' ? Object.entries(d).map(([n, v]) => n + (typeof v === 'object' ? '/' : '')).join('  ') || '(empty)' : `ls: no such folder: ${a}`; }
    };
    $('form', body).onsubmit = e => {
      e.preventDefault();
      const line = input.value.trim(), [cmd, ...rest] = line.split(' '); input.value = '';
      if (line) past.push(line); at = past.length;
      if (cmd === 'clear') return void (out.textContent = '');
      out.textContent += `\ntda$ ${line}` + (cmd ? '\n' + (Object.hasOwn(commands, cmd) ? commands[cmd](rest.join(' ')) : `Unknown command: ${cmd}. Type "help".`) : '');
      body.scrollTop = body.scrollHeight;
    };
    input.onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1))); input.value = past[at] || ''; } };
    body.onclick = () => { if (!String(getSelection())) input.focus(); };
    setTimeout(() => input.focus());
  } },

  settings: { name: 'Settings', run(body) {
    const walls = ['Aurora', 'Orbit', 'Horizon', 'Solid'];
    body.innerHTML = `<h3>Wallpaper</h3><div class="row">${walls.map((w, n) => `<button class="swatch" data-w="${n}">${w}</button>`).join('')}</div>
    <h3>Theme</h3><div class="row"><button data-t="dark">Dark</button><button data-t="light">Light</button></div>
    <h3>Interface</h3><label class="set">Accent color<input type="color" data-k="accent"></label><label class="set">Animations<input type="checkbox" data-k="motion"></label><label class="set">Large icons<input type="checkbox" data-k="large"></label>
    <h3>Profile</h3><label class="set">Name<input data-k="name" maxlength="30" style="max-width:200px"></label><p><button data-a="reset">Erase all TDA data</button></p>`;
    const mark = () => { $$('[data-w]', body).forEach(b => b.classList.toggle('on', +b.dataset.w === settings.wall)); $$('[data-t]', body).forEach(b => b.classList.toggle('on', b.dataset.t === settings.theme)); };
    $$('[data-w]', body).forEach(b => b.onclick = () => { settings.wall = +b.dataset.w; apply(); mark(); });
    $$('[data-t]', body).forEach(b => b.onclick = () => { settings.theme = b.dataset.t; apply(); mark(); });
    $$('[data-k]', body).forEach(el => {
      const k = el.dataset.k, p = el.type === 'checkbox' ? 'checked' : 'value';
      el.oninput = () => { settings[k] = k === 'name' ? el.value.trim() || 'TDA User' : el[p]; apply(); };
    });
    $('[data-a=reset]', body).onclick = async () => {
      if (!await ask('Erase all notes, files and settings?', null)) return;
      try { ['settings', 'fs', 'notes'].forEach(k => localStorage.removeItem('tda.' + k)); } catch { /* storage blocked */ }
      location.reload();
    };
    const sync = () => { mark(); $$('[data-k]', body).forEach(el => { if (el !== document.activeElement) el[el.type === 'checkbox' ? 'checked' : 'value'] = settings[el.dataset.k]; }); };
    document.addEventListener('settings', sync); sync();
    return { stop: () => document.removeEventListener('settings', sync) };
  } },

  notes: { name: 'Notes', run(body) {
    let id = notes[0]?.id;
    function draw() {
      const n = notes.find(x => x.id === id);
      body.innerHTML = `<div class="split"><aside><button data-a="new">New note</button>${notes.map(x => `<button data-id="${x.id}" class="${x.id === id ? 'on' : ''}">${esc(x.text.split('\n')[0] || 'Empty note')}</button>`).join('')}</aside>${n ? `<div class="editor"><textarea aria-label="Note">${esc(n.text)}</textarea><div class="row"><span class="muted">Saves automatically</span><button data-a="del">Delete note</button></div></div>` : '<p class="empty">No note selected. Create a new note.</p>'}</div>`;
      $('[data-a=new]', body).onclick = () => { id = Date.now(); notes.unshift({ id, text: '' }); save('notes', notes); draw(); $('textarea', body).focus(); };
      $$('[data-id]', body).forEach(b => b.onclick = () => { id = +b.dataset.id; draw(); });
      if (!n) return;
      $('textarea', body).oninput = e => { n.text = e.target.value; save('notes', notes); $(`[data-id="${id}"]`, body).textContent = n.text.split('\n')[0] || 'Empty note'; };
      $('[data-a=del]', body).onclick = async () => { if (await ask('Delete this note?', null)) { notes = notes.filter(x => x !== n); id = notes[0]?.id; save('notes', notes); draw(); } };
    }
    draw();
  } },

  calc: { name: 'Calculator', run(body) {
    let cur = '0', acc = null, op = null, fresh = true;
    const keys = ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', '.', '='];
    body.innerHTML = `<div class="calc" tabindex="0"><output>0</output>${keys.map(k => `<button>${k}</button>`).join('')}</div>`;
    const calc = () => { const b = +cur, r = op === '+' ? acc + b : op === '−' ? acc - b : op === '×' ? acc * b : acc / b; return Number.isFinite(r) ? String(+r.toPrecision(12)) : 'Error'; };
    function press(k) {
      if (cur === 'Error') { cur = '0'; acc = op = null; fresh = true; }
      if (/^\d$/.test(k)) { cur = fresh || cur === '0' ? k : (cur + k).slice(0, 15); fresh = false; }
      else if (k === '.') { if (fresh) cur = '0.'; else if (!cur.includes('.')) cur += '.'; fresh = false; }
      else if (k === 'C') { cur = '0'; acc = op = null; fresh = true; }
      else if (k === '⌫') { if (!fresh) cur = cur.slice(0, -1).replace(/^-?$/, '0'); }
      else if (k === '±') { cur = String(-cur); fresh = false; }
      else if (k === '%') { cur = String(cur / 100); fresh = false; }
      else if (k === '=') { if (op) { cur = calc(); acc = op = null; } fresh = true; }
      else { if (op && !fresh) cur = calc(); acc = +cur; op = k; fresh = true; }
      $('output', body).textContent = cur;
    }
    $$('button', body).forEach(b => b.onclick = e => { press(b.textContent); if (e.detail) $('.calc', body).focus(); });
    $('.calc', body).onkeydown = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key === 'Enter' && e.target.tagName === 'BUTTON')) return;
      const k = { '/': '÷', '*': '×', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C' }[e.key] || e.key;
      if (keys.includes(k)) { e.preventDefault(); press(k); }
    };
    $('.calc', body).focus();
  } },

  store: { name: 'App Center', run(body) {
    body.innerHTML = '<h2>Built-in apps</h2><p class="muted">Select an app to launch it.</p><div class="grid"></div>';
    appButtons($('.grid', body));
  } },

  monitor: { name: 'System Monitor', run(body) {
    const stats = [['CPU', 23], ['Memory', 48], ['Storage', 36]];
    body.innerHTML = '<p class="muted">Simulated values. These do not measure your device.</p>' + stats.map(([n]) => `<p style="margin-top:14px">${n} <b></b></p><meter min="0" max="100"></meter>`).join('');
    const tick = () => stats.forEach((s, n) => {
      if (n < 2) s[1] = Math.round(Math.max(8, Math.min(88, s[1] + Math.random() * 14 - 7)));
      $$('meter', body)[n].value = s[1]; $$('b', body)[n].textContent = s[1] + '% (simulated)';
    });
    tick(); const t = setInterval(tick, 1200);
    return { stop: () => clearInterval(t) };
  } }
};

/* ---------- window manager ---------- */
const wins = {}; let z = 10, opened = 0;
function focusWin(id) {
  Object.values(wins).forEach(w => w.el.classList.remove('active'));
  const w = wins[id]; if (!w) return;
  w.el.classList.remove('min'); w.el.classList.add('active'); w.el.style.zIndex = ++z;
}
function focusTop() {
  const top = Object.entries(wins).filter(([, w]) => !w.el.classList.contains('min')).sort((a, b) => b[1].el.style.zIndex - a[1].el.style.zIndex)[0];
  if (top) { focusWin(top[0]); top[1].el.focus(); } else $('#dock button').focus();
}
function openApp(id, arg) {
  closePops();
  if (wins[id]) { focusWin(id); wins[id].el.focus(); wins[id].api.show?.(arg); return; }
  const el = document.createElement('section'), offset = (opened++ % 6) * 24;
  el.className = 'win'; el.tabIndex = -1; el.setAttribute('aria-label', APPS[id].name);
  el.style.left = Math.max(8, Math.min(120 + offset, innerWidth - 690)) + 'px';
  el.style.top = 20 + offset + 'px';
  el.innerHTML = `<header tabindex="0" title="Drag, or use arrow keys, to move"><b>${APPS[id].name}</b><span><button aria-label="Minimize">–</button><button aria-label="Maximize or restore">□</button><button aria-label="Close">×</button></span></header><main></main>`;
  $('#windows').append(el);
  const w = wins[id] = { el, api: {} };
  const [min, max, close] = $$('header button', el), head = $('header', el);
  min.onclick = () => { el.classList.add('min'); el.classList.remove('active'); focusTop(); };
  max.onclick = () => el.classList.toggle('max');
  close.onclick = () => { w.api.stop?.(); delete wins[id]; el.classList.add('closing'); setTimeout(() => el.remove(), 200); renderDock(); focusTop(); };
  el.addEventListener('focusin', () => { if (!el.classList.contains('active') && !el.classList.contains('min') && wins[id] === w) focusWin(id); });
  head.onkeydown = e => {
    const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!d || e.target !== head || el.classList.contains('max')) return;
    e.preventDefault(); el.style.left = el.offsetLeft + d[0] + 'px'; el.style.top = el.offsetTop + d[1] + 'px'; clamp(el);
  };
  el.addEventListener('pointerdown', e => { if (!e.target.closest('header button')) focusWin(id); });
  head.ondblclick = e => { if (!e.target.closest('button')) max.onclick(); };
  head.onpointerdown = e => {
    if (e.target.closest('button') || el.classList.contains('max')) return;
    const dx = e.clientX - el.offsetLeft, dy = e.clientY - el.offsetTop;
    head.setPointerCapture(e.pointerId);
    head.onpointermove = m => {
      el.style.left = Math.max(80 - el.offsetWidth, Math.min(innerWidth - 80, m.clientX - dx)) + 'px';
      el.style.top = Math.max(0, Math.min(innerHeight - 120, m.clientY - dy)) + 'px';
    };
    head.onlostpointercapture = () => head.onpointermove = null;
  };
  clamp(el); focusWin(id); el.focus();
  w.api = APPS[id].run($('main', el), arg) || {};
  renderDock();
}

function clamp(el) {
  if (el.classList.contains('max')) return;
  el.style.left = Math.max(0, Math.min(el.offsetLeft, innerWidth - el.offsetWidth)) + 'px';
  el.style.top = Math.max(0, Math.min(el.offsetTop, innerHeight - el.offsetHeight - 78)) + 'px';
}
addEventListener('resize', () => Object.values(wins).forEach(w => clamp(w.el)));

/* ---------- desktop shell ---------- */
function iconButton(label, glyph, action) {
  const b = document.createElement('button'); b.className = 'icon';
  b.innerHTML = `<span class="tile">${icon(glyph)}</span><span>${esc(label)}</span>`; b.onclick = action; return b;
}
function appButtons(box, filter = '') {
  box.replaceChildren(...Object.entries(APPS).filter(([, a]) => a.name.toLowerCase().includes(filter.toLowerCase())).map(([id, a]) => iconButton(a.name, id, () => openApp(id))));
  if (!box.children.length) box.innerHTML = '<p class="empty">No apps found.</p>';
}
function renderDesktop() {
  $('#icons').replaceChildren(
    ...['files', 'browser', 'notes', 'terminal'].map(id => iconButton(APPS[id].name, id, () => openApp(id))),
    ...Object.entries(fs.Desktop || {}).map(([n, v]) => iconButton(n, typeof v === 'object' ? 'files' : 'file', () => openApp('files', typeof v === 'object' ? { path: ['Desktop', n] } : { path: ['Desktop'], file: n }))));
}
let opener = null;
function closePops() { $$('.pop').forEach(p => p.hidden = true); }
function toggle(id, render) {
  const p = $('#' + id), show = p.hidden; closePops();
  if (show) { opener = document.activeElement; p.hidden = false; render(p); if (!p.contains(document.activeElement)) $('button,input', p)?.focus(); }
  else opener?.focus();
}
const launcher = () => toggle('launcher', p => {
  p.innerHTML = `<input placeholder="Search apps" aria-label="Search apps"><div class="grid"></div><p class="row" style="margin-top:10px"><b style="flex:1">${esc(user())}</b><button>Switch profile</button></p>`;
  appButtons($('.grid', p)); $('input', p).oninput = e => appButtons($('.grid', p), e.target.value);
  $('.row button', p).onclick = () => { closePops(); profiles(); };
  $('input', p).focus();
});
const notifications = () => toggle('notifs', function draw(p) {
  p.innerHTML = `<div class="row"><b style="flex:1">${new Date().toDateString()}</b><button>Clear</button></div>` + (alerts.map(a => `<p style="margin:8px 0">${esc(a.msg)}<br><small class="muted">${a.at}</small></p>`).join('') || '<p class="empty">No notifications.</p>');
  $('button', p).onclick = e => { e.stopPropagation(); alerts.length = 0; draw(p); };
});
const quick = () => toggle('quick', p => {
  p.innerHTML = `<b>Quick settings</b><label class="set">Volume (UI sound)<input type="range" max="100" data-k="volume"></label><label class="set">Brightness (simulated)<input type="range" min="30" max="100" data-k="bright"></label><div class="row"><button data-a="theme">Switch theme</button><button data-a="motion">Toggle animations</button></div>`;
  $$('input', p).forEach(i => { i.value = settings[i.dataset.k]; i.oninput = () => { settings[i.dataset.k] = +i.value; apply(); }; });
  $('[data-k=volume]', p).onchange = beep;
  $('[data-a=theme]', p).onclick = () => { settings.theme = settings.theme === 'dark' ? 'light' : 'dark'; apply(); };
  $('[data-a=motion]', p).onclick = () => { settings.motion = !settings.motion; apply(); notify('Animations ' + (settings.motion ? 'on' : 'off')); };
});
function renderDock() {
  const dock = $('#dock');
  const make = (label, html, action, cls = '') => { const b = document.createElement('button'); b.title = label; b.setAttribute('aria-label', label); b.className = cls; b.innerHTML = html; b.onclick = action; return b; };
  dock.replaceChildren(
    make('Start menu', `<span class="tile">${icon('tda')}</span>`, launcher),
    ...Object.entries(APPS).map(([id, a]) => make(a.name, `<span class="tile">${icon(id)}</span>`, () => {
      const w = wins[id];
      if (w?.el.classList.contains('active') && !w.el.classList.contains('min')) $('header button', w.el).click(); else openApp(id);
    }, wins[id] ? 'run' : '')),
    make('Quick settings', icon('quick'), quick),
    make('Notifications', icon('bell'), notifications),
    make('Clock and calendar', '', notifications, 'clock'));
  tickClock();
}
function tickClock() {
  const c = $('#dock .clock'), d = new Date();
  if (c) c.innerHTML = `${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}<br>${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

$('#desktop').addEventListener('contextmenu', e => {
  if (e.target.closest('.win,#dock,.pop')) return;
  e.preventDefault(); closePops();
  const m = $('#menu');
  const actions = { 'New folder': () => { fs.Desktop ||= {}; newItem(['Desktop'], true); }, 'New text file': () => { fs.Desktop ||= {}; newItem(['Desktop'], false); }, 'Next wallpaper': () => { settings.wall = (settings.wall + 1) % 4; apply(); }, 'Open Terminal': () => openApp('terminal'), 'Settings': () => openApp('settings') };
  m.replaceChildren(...Object.entries(actions).map(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { closePops(); fn(); }; return b; }));
  m.hidden = false;
  m.style.left = Math.min(e.clientX, innerWidth - 200) + 'px';
  m.style.top = Math.max(0, Math.min(e.clientY, innerHeight - m.offsetHeight - 8)) + 'px';
  opener = document.activeElement; $('button', m).focus();
});
document.addEventListener('pointerdown', e => { if (!e.target.closest('.pop,#dock,#modal')) closePops(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $$('.pop').some(p => !p.hidden)) { closePops(); opener?.focus(); } });

/* ---------- startup ---------- */
const logo = `<div class="logo">${icon('tda').replace('<svg', '<svg style="width:100%;height:100%"')}</div>`;
function screen(html) { $('#boot').hidden = false; const s = $('#stage'); s.innerHTML = html; return s; }
function profiles() {
  $('#desktop').hidden = true;
  const s = screen(`${logo}<h2>Welcome</h2><p>Choose a profile</p><small>Local interface profiles only, not secure accounts.<br>No password; both share the same data.</small><div class="row"><button><span class="avatar">${esc(settings.name[0].toUpperCase())}</span>${esc(settings.name)}</button><button><span class="avatar">G</span>Guest</button></div>`);
  $('button', s).focus();
  $$('button', s).forEach((b, i) => b.onclick = () => {
    guest = i === 1;
    $('#boot').hidden = true; $('#desktop').hidden = false;
    notify('Welcome, ' + user()); $('#dock button').focus();
  });
}
apply(); renderDesktop(); renderDock(); setInterval(tickClock, 1000);
screen(`${logo}<h2>TDA OS</h2><div class="load"><i></i></div>`);
setTimeout(profiles, 1900);
