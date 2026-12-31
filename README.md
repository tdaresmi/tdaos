# TDA OS 1.0

TDA OS is a browser-based desktop environment built with plain HTML, CSS and JavaScript. It is not a real operating system.

## Features
- Boot screen and local profile selection (your profile or Guest)
- Desktop, dock, app launcher, context menu, notifications, quick settings
- Windows that move, resize, minimize, maximize and close
- File Manager (virtual files), TDA Browser, Terminal, Settings, Notes, Calculator, App Center, System Monitor
- Dark and light themes, four wallpapers

## Installation
No build step or dependencies. Keep `index.html`, `styles.css` and `script.js` in one folder and open `index.html`.
Optional local server: `python3 -m http.server`, then visit http://localhost:8000

## Browser compatibility
Intended for current Chrome, Edge, Firefox and Safari (roughly 2023 or newer). Version 1.0 was tested only in headless Chromium.

## Keyboard
Tab moves between controls. With a window title bar focused, arrow keys move the window. Escape closes dialogs and pop-up panels. Terminal: Up/Down for history.

## Privacy and local storage
- Settings, notes and virtual files are stored unencrypted in this browser's localStorage (`tda.settings`, `tda.fs`, `tda.notes`).
- No accounts, analytics or backend. Visiting a site in TDA Browser, or using its web search link (DuckDuckGo), contacts that external service.
- Profiles are local interface profiles, not secure accounts. There are no passwords and Guest sees the same data.
- Erase everything with Settings > Erase all TDA data. Clearing browser data also deletes it.
- Depending on the browser, pages opened from local files may share storage.

## Known limitations
- Many sites refuse to be framed, and others break under the restricted iframe sandbox (no cookies or site storage). Use "Open in a new tab".
- Back/Forward do not track links followed inside an embedded page.
- Monitor statistics and brightness are simulated; volume affects only a UI beep.
- Running TDA OS in two tabs can overwrite changes.
- No file import/export or moving files between folders.
- No resizing on phones; touch long-press may not open the desktop menu (notably iOS).
