# NOVA OS 1.0

NOVA OS, gerçek bir işletim sistemi değil; HTML, CSS ve JavaScript ile hazırlanmış, tarayıcıda çalışan etkileşimli bir masaüstü simülasyonudur. Backend, veritabanı, derleme veya paket kurulumu gerektirmez.

## Siteyi kendi hosting alanınızda yayınlama

1. İndirdiğiniz ZIP dosyasını bilgisayarınızda açın.
2. ZIP içindeki site dosyalarını (özellikle `index.html`, `styles.css`, `script.js`, `favicon.svg` ve `assets/` klasörü) hosting panelinizin web kök klasörüne yükleyin. Çoğu cPanel hostingde bu klasör `public_html` olur. Dosyalar bir alt klasörde kalmamalı; `index.html` doğrudan web kökünde bulunmalıdır.
3. Alan adı ayarlarınızdan `novaos.tdasistan.com.tr` adresini aynı hosting hesabının web kök klasörüne yönlendirin. DNS kayıt türü ve hedef değer hosting sağlayıcınıza göre değişir; panelinizde gösterilen A veya CNAME hedefini kullanın.
4. Hosting panelinizde alan adı için ücretsiz SSL/HTTPS sertifikasını etkinleştirin. DNS güncellemesi tamamlandığında `https://novaos.tdasistan.com.tr` adresini açıp sayfanın yüklendiğini kontrol edin.

Bu paket dosyaları sizin sunucunuza otomatik yüklemez ve DNS ayarlarını değiştirmez. Hosting sağlayıcısına göre menü adları değişebilir.

## Yerelde çalıştırma

Dosyaları aynı klasörde tutun ve `index.html` dosyasını güncel bir tarayıcıda açın. İsteğe bağlı olarak klasörde `python3 -m http.server 8000` komutunu çalıştırıp `http://localhost:8000` adresini ziyaret edebilirsiniz.

## Uygulamalar ve kısıtlamalar

Masaüstünde uygulama başlatıcısı, dosya yöneticisi, NOVA Browser, terminal, ayarlar, notlar, hesap makinesi, App Center ve Sistem Monitörü bulunur. Pencereler taşınabilir, yeniden boyutlandırılabilir, küçültülebilir, büyütülebilir ve kapatılabilir. Küçük ekranlarda uygulama pencereleri ekrana uyarlanır; mobilde pencere boyutlandırma desteklenmez.

Ayarlar, notlar ve sanal dosyalar şifrelenmeden, yalnızca o tarayıcının `localStorage` alanında tutulur. Bu veriler başka cihazlarla eşitlenmez; tarayıcı verisini temizlemek bunları siler. Profiller yerel arayüz seçimidir, güvenli hesap değildir ve parola kullanmaz. Sistem Monitörü ve parlaklık değerleri simüle edilmiştir. NOVA Browser içinden ziyaret edilen dış siteler kendi hizmetlerine bağlanır; bazı siteler çerçevelemeyi engelleyebilir, bu durumda yeni sekmede açma bağlantısı kullanılabilir. Kaynak arayüz dili İngilizcedir.

## Dosyalar

`index.html` uygulama girişidir; `styles.css` görünümü, `script.js` uygulama davranışını, `favicon.svg` sekme simgesini ve `assets/images/icon.png` uygulama simgesini içerir. Sunucuda bu dosyaların aynı göreli yollarla korunması gerekir.
