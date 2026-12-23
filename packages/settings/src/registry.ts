import { rawEnv } from '@core/config';
import type { ConfigFieldDef, ConfigSectionDef } from '@core/module-kit';
import { moduleConfig } from '@core/module-kit/registry';

/**
 * `LANDING_ROUTE` in `.env` is the documented bootstrap fallback for `app.landing_route` (§4.7):
 * with no row in `configurations`, THIS is what `/` serves. Read without validating the whole
 * environment — this registry is built while modules are still being imported.
 */
function landingFallback(): string {
  const v = rawEnv('LANDING_ROUTE');
  return v?.startsWith('/') && !v.startsWith('//') ? v : '/';
}

/**
 * The zone the application reads its own clock in (`core.get_current_datetime`, date-range
 * reports). Rows are stored in UTC; this only decides when "hari ini" begins. With no row in
 * `configurations` the zone the process runs in applies — `Intl` resolves that from `TZ`.
 */
function timezoneFallback(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Built-in configuration sections (PRD E-8). Everything an admin may change at runtime lives
 * here, never in .env (E-6). Modules add their own through `config.ts` (extension point 6);
 * the settings form is GENERATED from this registry (E-3).
 */
export const CORE_CONFIG: readonly ConfigSectionDef[] = [
  {
    section: 'app',
    title: { id: 'Aplikasi', en: 'Application' },
    note: {
      id: 'Identitas, halaman baku, tema, dan bahasa.',
      en: 'Identity, default pages, theme and language.',
    },
    order: 0,
    // Presentation only: the three blocks the Application tab is drawn in.
    groups: [
      { key: 'identity', title: { id: 'Aplikasi', en: 'Application' } },
      { key: 'handlers', title: { id: 'Halaman baku', en: 'Default handler' } },
      { key: 'appearance', title: { id: 'Tema & tata letak', en: 'Theme & layout' } },
      {
        key: 'seo',
        title: { id: 'SEO', en: 'SEO' },
        note: {
          id: 'Apa yang boleh dirayapi mesin pencari, dan gambar yang tampil saat tautan situs dibagikan. Peta situs (/sitemap.xml) dibuat otomatis dari halaman publik.',
          en: 'What search engines may crawl, and the picture shown when a link to the site is shared. The sitemap (/sitemap.xml) is generated from the public pages.',
        },
      },
      {
        key: 'availability',
        title: { id: 'Ketersediaan', en: 'Availability' },
        note: {
          id: 'Menutup aplikasi sementara untuk semua orang kecuali administrator.',
          en: 'Temporarily closes the application to everyone but administrators.',
        },
      },
    ],
    fields: [
      {
        key: 'app.name',
        type: 'string',
        title: { id: 'Nama aplikasi', en: 'Application name' },
        note: {
          id: 'Tampil di kiri atas setiap halaman, judul tab halaman depan, dan email keluar. APP_LANDING_TITLE di .env menimpanya untuk email.',
          en: 'Shown top-left on every page, in the landing page tab title, and in outgoing e-mail. APP_LANDING_TITLE in .env overrides it for e-mail.',
        },
        default: 'Dashboard',
        public: true,
        max: 120,
        order: 0,
        group: 'identity',
        width: 'half',
      },
      {
        key: 'app.landing_lead',
        type: 'string',
        title: { id: 'Kalimat pembuka', en: 'Landing lead' },
        note: {
          id: 'Satu kalimat di bawah nama aplikasi: footer halaman publik dan panel layout masuk split-hero. Kosongkan untuk memakai APP_LANDING_LEAD dari .env, atau teks bawaan.',
          en: 'One line under the application name: the public footer and the split-hero sign-in panel. Leave empty to fall back to APP_LANDING_LEAD from .env, or the built-in copy.',
        },
        default: null,
        public: true,
        max: 500,
        order: 1,
        group: 'identity',
        width: 'half',
      },
      {
        key: 'app.logo_url',
        type: 'string',
        title: { id: 'URL logo', en: 'Logo URL' },
        note: {
          id: 'URL absolut atau path (mis. /files/…/content). Tema kustom yang mengunggah logonya sendiri menimpa ini selama tema itu aktif.',
          en: 'Absolute URL or path (e.g. /files/…/content). A custom theme that uploaded its own logo overrides this while that theme is active.',
        },
        default: null,
        public: true,
        max: 512,
        order: 2,
        group: 'identity',
        width: 'half',
      },
      {
        key: 'app.share_image',
        type: 'image',
        title: { id: 'Gambar bagikan baku', en: 'Default share image' },
        note: {
          id: 'Gambar pratinjau (og:image) saat tautan situs dibagikan ke media sosial — halaman depan dan setiap halaman publik yang tidak punya gambar sendiri. Ideal 1200 × 630 px. Kosongkan untuk memakai /og-image.jpg bawaan.',
          en: 'The preview image (og:image) when a link to the site is shared on social networks — the landing page and every public page without an image of its own. Ideal 1200 × 630 px. Leave empty for the built-in /og-image.jpg.',
        },
        default: null,
        public: true,
        order: 12,
        group: 'seo',
        width: 'full',
      },
      {
        key: 'app.landing_route',
        type: 'public_route',
        title: { id: 'Halaman depan (anonim)', en: 'Landing page (anonymous)' },
        note: {
          id: 'Halaman yang disajikan di / untuk pengunjung yang belum masuk — hanya halaman publik yang bisa dipilih. Kosongkan untuk memakai LANDING_ROUTE dari .env.',
          en: 'The page / serves to anonymous visitors — only public pages can be chosen. Leave empty to fall back to LANDING_ROUTE from .env.',
        },
        default: landingFallback(),
        public: true,
        order: 4,
        group: 'handlers',
        width: 'third',
      },
      {
        key: 'app.home_route',
        type: 'route',
        title: { id: 'Halaman setelah masuk', en: 'Home after sign-in' },
        default: '/dashboard',
        public: true,
        order: 5,
        group: 'handlers',
        width: 'third',
      },
      {
        key: 'app.not_found_route',
        type: 'not_found_route',
        title: { id: 'Penangkap halaman 404', en: '404 handler' },
        note: {
          id: 'Modul yang ditanya untuk setiap URL yang tidak dikenal (kategori, produk, artikel). Hanya halaman yang dideklarasikan modul sebagai penangkapnya yang ditawarkan; URL yang tidak dikenali modul tetap 404. Kosongkan untuk memakai 404 bawaan.',
          en: 'The module asked about every unknown URL (categories, products, posts). Only pages a module declared as its handler are offered; a URL the module does not recognise stays 404. Leave empty for the built-in 404.',
        },
        default: null,
        public: true,
        order: 6,
        group: 'handlers',
        width: 'third',
      },
      {
        key: 'app.default_theme',
        type: 'theme',
        title: { id: 'Tema baku', en: 'Default theme' },
        note: {
          id: 'Dilihat pengunjung anonim dan pengguna yang belum memilih.',
          en: 'Seen by anonymous visitors and users without a choice.',
        },
        default: 'warm',
        public: true,
        order: 7,
        group: 'appearance',
        width: 'third',
      },
      {
        key: 'app.favicon_url',
        type: 'string',
        title: { id: 'URL favicon', en: 'Favicon URL' },
        note: {
          id: 'URL absolut atau path (mis. /files/…/content) ke berkas PNG/SVG/ICO persegi. Kosongkan untuk favicon bawaan. Tema kustom yang mengunggah favicon-nya sendiri menimpa ini selama tema itu aktif.',
          en: 'Absolute URL or path (e.g. /files/…/content) to a square PNG/SVG/ICO. Leave empty for the built-in favicon. A custom theme that uploaded its own favicon overrides this while that theme is active.',
        },
        default: null,
        public: true,
        max: 512,
        order: 3,
        group: 'identity',
        width: 'half',
      },
      {
        key: 'app.apple_touch_icon_url',
        type: 'string',
        title: { id: 'URL ikon Apple (apple-touch-icon)', en: 'Apple touch icon URL' },
        note: {
          id: 'PNG persegi 180 × 180 px untuk ikon layar utama iPhone/iPad. Kosongkan untuk memakai favicon (jika bukan SVG/ICO) atau ikon bawaan.',
          en: 'Square 180 × 180 px PNG for the iPhone/iPad home-screen icon. Leave empty to use the favicon (when it is not SVG/ICO) or the built-in icon.',
        },
        default: null,
        public: true,
        max: 512,
        order: 3.1,
        group: 'identity',
        width: 'half',
      },
      {
        key: 'app.theme_color',
        type: 'string',
        title: { id: 'Warna tema browser', en: 'Browser theme colour' },
        note: {
          id: 'Warna hex (mis. #5D4037) untuk meta theme-color: bilah alamat browser ponsel dan kartu aplikasi. Kosongkan untuk tidak memasangnya.',
          en: 'Hex colour (e.g. #5D4037) for the theme-color meta: the mobile browser address bar and app cards. Leave empty to omit it.',
        },
        default: null,
        public: true,
        max: 32,
        order: 3.2,
        group: 'identity',
        width: 'half',
      },
      {
        key: 'app.allowed_themes',
        type: 'list',
        title: { id: 'Tema yang boleh dipilih', en: 'Allowed themes' },
        note: {
          id: 'Kosong = semua tema terdaftar. Satu tema = terkunci.',
          en: 'Empty = every registered theme. One theme = locked.',
        },
        default: [],
        public: true,
        options: [],
        order: 10,
        group: 'appearance',
        width: 'full',
      },
      {
        key: 'app.default_locale',
        type: 'locale',
        title: { id: 'Bahasa baku', en: 'Default language' },
        default: 'en',
        public: true,
        order: 8,
        group: 'appearance',
        width: 'third',
      },
      {
        key: 'app.timezone',
        type: 'timezone',
        title: { id: 'Zona waktu', en: 'Timezone' },
        note: {
          id: 'Nama IANA, mis. Asia/Jakarta. Data tetap disimpan dalam UTC; ini yang menentukan kapan "hari ini" dimulai bagi asisten AI dan laporan berentang tanggal. Kosongkan untuk memakai zona waktu server (TZ).',
          en: 'IANA name, e.g. Asia/Jakarta. Data is still stored in UTC; this decides when “today” begins for the AI assistant and for date-range reports. Leave empty to use the server’s own zone (TZ).',
        },
        default: timezoneFallback(),
        public: true,
        max: 64,
        order: 9,
        group: 'appearance',
        width: 'third',
      },
      // ---- robots.txt (F-7). The body `GET /robots.txt` serves; the handler always appends the
      // `Sitemap:` line, so the setting only decides what crawlers may and may not visit.
      {
        key: 'app.robots_txt',
        type: 'text',
        title: { id: 'Isi robots.txt', en: 'robots.txt body' },
        note: {
          id: 'Aturan untuk perayap mesin pencari; baris Sitemap ditambahkan otomatis. Kosongkan untuk aturan bawaan: izinkan semua kecuali dasbor, halaman modul, halaman masuk, pemilih tema/bahasa, dan tautan undangan.',
          en: 'Rules for search-engine crawlers; the Sitemap line is added automatically. Leave empty for the built-in rules: allow everything except the dashboard, module pages, sign-in, the theme/language pickers and invitation links.',
        },
        default: null,
        public: true,
        max: 4000,
        order: 11,
        group: 'seo',
        width: 'full',
      },
      {
        key: 'app.twitter_site',
        type: 'string',
        title: { id: 'Akun X (Twitter) situs', en: 'Site X (Twitter) account' },
        note: {
          id: 'Nama pengguna X pemilik situs, mis. @kpbi_official, untuk meta twitter:site di kartu tautan. Kosongkan bila tidak punya.',
          en: 'The X username that owns the site, e.g. @example, for the twitter:site meta on link cards. Leave empty when there is none.',
        },
        default: null,
        public: true,
        max: 64,
        order: 11.5,
        group: 'seo',
        width: 'full',
      },
      // ---- Maintenance mode (E-10). The runtime switch, per tenant with global fallback like every
      // other setting; MAINTENANCE_MODE in .env is the deployment-wide switch for when the database
      // itself is the thing being worked on. Either one closes the doors to everyone outside the
      // Administrator group; the .env one also hides every public page, this one leaves public
      // pages up and lets modules decide what to switch off (`locals.maintenance` on the web,
      // `maintenanceState()` in the API).
      {
        key: 'app.maintenance_mode',
        type: 'boolean',
        title: { id: 'Mode pemeliharaan', en: 'Maintenance mode' },
        note: {
          id: 'Aktif: hanya anggota grup Administrator (dan superadmin) yang bisa masuk dan bekerja; pengguna lain melihat halaman pemeliharaan, pengunjung anonim masih bisa membuka halaman publik. Modul membaca nilai ini untuk mematikan fiturnya sendiri. MAINTENANCE_MODE=true di .env menutup seluruh aplikasi, termasuk halaman publik, kecuali halaman masuk.',
          en: 'On: only members of the Administrator group (and superadmins) can sign in and work; other users see the maintenance page, anonymous visitors can still open public pages. Modules read this value to switch their own features off. MAINTENANCE_MODE=true in .env closes the whole application, public pages included, except the sign-in page.',
        },
        default: false,
        public: true,
        order: 12,
        group: 'availability',
        width: 'full',
      },
    ],
  },
  {
    // The public site header beyond brand and sign-in: the thin row above it and the menu bar
    // under it. A row with no items is not drawn at all, so an empty section changes nothing.
    section: 'site',
    title: { id: 'Header situs', en: 'Site header' },
    note: {
      id: 'Baris tambahan di header halaman publik. Kotak pencarian dan ikon seperti keranjang datang dari modul, bukan dari sini.',
      en: 'Extra rows in the header of public pages. The search box and icons such as a cart come from modules, not from here.',
    },
    order: 1,
    fields: [
      {
        key: 'site.topbar',
        type: 'menu',
        title: { id: 'Baris atas', en: 'Top bar' },
        note: {
          id: 'Baris tipis di atas header: teks promo, tautan bantuan. Satu item per baris, tanpa submenu. Tulis "Teks Indonesia | English text" untuk dua bahasa, dan tambahkan "-> /path" atau "-> https://situs-lain.com" agar item menjadi tautan (tautan ke situs lain terbuka di tab baru). Pemilih bahasa pindah ke baris ini selama baris ini tampil.',
          en: 'A thin row above the header: promo copy, help links. One item per line, no submenus. Write "Teks Indonesia | English text" for both languages, and add "-> /path" or "-> https://other-site.com" to make an item a link (links to other sites open in a new tab). The language picker moves to this row while it is shown.',
        },
        default: null,
        public: true,
        max: 1,
        order: 0,
      },
      {
        key: 'site.topbar_end',
        type: 'menu',
        title: { id: 'Baris atas — kanan', en: 'Top bar — right' },
        note: {
          id: 'Teks atau tautan di ujung kanan baris atas, di kiri pemilih bahasa — kontak, bantuan. Satu item per baris; garis pemisah digambar otomatis. Awali label dengan [nama-ikon] untuk ikon: [wa] WhatsApp, [phone] atau [tel] telepon, [mail] atau [email] email, [help] atau [?] bantuan, [info] atau [i] info, [warning] atau [!] peringatan — atau nama ikon lain, mis. [clock], [home], [cart]. Contoh: "[wa] +62-812-3456-7890 -> https://wa.me/6281234567890".',
          en: 'Text or links at the right end of the top bar, left of the language picker — contact, help. One item per line; separators are drawn for you. Start a label with [icon-name] for an icon: [wa] WhatsApp, [phone] or [tel] phone, [mail] or [email] e-mail, [help] or [?] help, [info] or [i] info, [warning] or [!] warning — or any other icon name, e.g. [clock], [home], [cart]. Example: "[wa] +62-812-3456-7890 -> https://wa.me/6281234567890".',
        },
        default: null,
        public: true,
        max: 1,
        order: 1,
      },
      {
        key: 'site.topbar_visibility',
        type: 'select',
        title: { id: 'Tampilkan baris atas', en: 'Show the top bar' },
        note: {
          id: 'Selalu, atau hanya untuk pengguna yang sudah masuk. Pengunjung anonim tidak melihat baris ini bila dipilih "Hanya setelah masuk".',
          en: 'Always, or only to signed-in users. Anonymous visitors do not see this row when "Only after sign-in" is chosen.',
        },
        default: 'always',
        options: [
          { value: 'always', label: { id: 'Selalu', en: 'Always' } },
          { value: 'signed_in', label: { id: 'Hanya setelah masuk', en: 'Only after sign-in' } },
        ],
        public: true,
        order: 2,
        width: 'half',
      },
      {
        key: 'site.menubar',
        type: 'menu',
        title: { id: 'Baris menu', en: 'Menu bar' },
        note: {
          id: 'Baris menu di bawah header, dengan submenu bertingkat: masukkan baris dengan 2 spasi untuk menjadikannya submenu item di atasnya. Tautan boleh path situs ini atau URL lengkap (https://…); item tanpa tautan hanya membuka submenunya. Tautan ke halaman modul yang dinonaktifkan disembunyikan otomatis.',
          en: 'A menu row under the header, with nested submenus: indent a line by 2 spaces to make it a submenu of the item above. A link may be a path on this site or a full URL (https://…); an item without a link only opens its submenu. Links to pages of a disabled module are hidden automatically.',
        },
        default: null,
        public: true,
        max: 4,
        order: 3,
      },
      {
        key: 'site.menubar_visibility',
        type: 'select',
        title: { id: 'Tampilkan baris menu', en: 'Show the menu bar' },
        note: {
          id: 'Selalu, atau hanya untuk pengguna yang sudah masuk. Pengunjung anonim tidak melihat baris ini bila dipilih "Hanya setelah masuk".',
          en: 'Always, or only to signed-in users. Anonymous visitors do not see this row when "Only after sign-in" is chosen.',
        },
        default: 'always',
        options: [
          { value: 'always', label: { id: 'Selalu', en: 'Always' } },
          { value: 'signed_in', label: { id: 'Hanya setelah masuk', en: 'Only after sign-in' } },
        ],
        public: true,
        order: 4,
        width: 'half',
      },
    ],
  },
  {
    section: 'security',
    title: { id: 'Keamanan', en: 'Security' },
    order: 10,
    groups: [{ key: 'google', title: { id: 'Masuk dengan Google', en: 'Sign in with Google' } }],
    fields: [
      {
        key: 'security.signup_enabled',
        type: 'boolean',
        title: { id: 'Pendaftaran mandiri', en: 'Self-service sign-up' },
        note: {
          id: 'Menimpa SIGNUP_ENABLED di .env bila diisi.',
          en: 'Overrides SIGNUP_ENABLED from .env when set.',
        },
        default: null,
        public: true,
        order: 0,
      },
      {
        key: 'security.session_hours',
        type: 'number',
        title: { id: 'Umur sesi (jam)', en: 'Session lifetime (hours)' },
        default: null,
        min: 1,
        max: 8760,
        order: 1,
      },
      {
        key: 'security.login_rate_limit',
        type: 'string',
        title: { id: 'Rate limit login', en: 'Login rate limit' },
        note: {
          id: 'Percobaan login gagal per IP dan per akun, bentuk <jumlah>/<detik>, mis. 10/900. Login yang berhasil tidak dihitung.',
          en: 'Failed login attempts per IP and per account, <count>/<seconds>, e.g. 10/900. Successful logins do not count.',
        },
        default: null,
        max: 20,
        order: 2,
      },
      {
        key: 'security.invitation_hours',
        type: 'number',
        title: { id: 'Masa berlaku tautan undangan (jam)', en: 'Invitation link validity (hours)' },
        note: {
          id: 'Undangan ke tenant ini (Pengguna → Undang) berlaku selama ini sejak dibuat; baku 72 jam.',
          en: 'Invitations into this tenant (Users → Invite) stay valid this long after creation; default 72 hours.',
        },
        default: 72,
        min: 1,
        max: 720,
        order: 8,
      },
      // ---- Google sign-in (A-8). Client id + secret come from Google Cloud Console → Credentials →
      // OAuth client (Web application); the authorised redirect URI is <origin>/auth/google/callback.
      // GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in .env are the bootstrap when these are empty (E-6).
      {
        key: 'security.google_enabled',
        group: 'google',
        type: 'boolean',
        title: { id: 'Masuk dengan Google', en: 'Sign in with Google' },
        note: {
          id: 'Menampilkan tombol Google di halaman masuk. Butuh client id dan secret di bawah (atau GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET di .env).',
          en: 'Shows the Google button on the sign-in page. Needs the client id and secret below (or GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET in .env).',
        },
        default: false,
        public: true,
        order: 3,
      },
      {
        key: 'security.google_client_id',
        group: 'google',
        type: 'string',
        title: { id: 'Google client id', en: 'Google client id' },
        default: null,
        max: 191,
        order: 4,
      },
      {
        key: 'security.google_client_secret',
        group: 'google',
        type: 'secret',
        title: { id: 'Google client secret', en: 'Google client secret' },
        note: {
          id: 'Di [Google Cloud Console](https://console.cloud.google.com/auth/clients/{value:security.google_client_id}) (Credentials → OAuth client, jenis Web application), isi Authorized redirect URIs dengan {origin}/auth/google/callback. Daftarkan satu URI untuk setiap domain tempat aplikasi dibuka.',
          en: 'In [Google Cloud Console](https://console.cloud.google.com/auth/clients/{value:security.google_client_id}) (Credentials → OAuth client, type Web application), add {origin}/auth/google/callback to Authorized redirect URIs. Register one URI for every domain the app is served from.',
        },
        order: 5,
      },
      {
        key: 'security.google_auto_create',
        group: 'google',
        type: 'boolean',
        title: { id: 'Buat akun otomatis dari Google', en: 'Auto-create accounts from Google' },
        note: {
          id: 'Bila mati, hanya email yang sudah terdaftar yang bisa masuk lewat Google.',
          en: 'When off, only already-registered e-mails can sign in through Google.',
        },
        default: false,
        order: 6,
      },
      {
        key: 'security.google_allowed_domains',
        group: 'google',
        type: 'string',
        title: { id: 'Domain email Google yang diizinkan', en: 'Allowed Google e-mail domains' },
        note: {
          id: 'Dipisah koma, mis. perusahaan.id, anak-usaha.id. Kosong = semua domain.',
          en: 'Comma-separated, e.g. company.com, subsidiary.com. Empty = any domain.',
        },
        default: null,
        max: 500,
        order: 7,
      },
      {
        key: 'security.google_app_client_ids',
        group: 'google',
        type: 'string',
        title: { id: 'Client id Google aplikasi', en: 'Google app client ids' },
        note: {
          id: 'Client id Android/iOS yang ID token-nya diterima saat aplikasi masuk dengan Google, dipisah koma. Client id web di atas selalu diterima.',
          en: 'Android/iOS client ids whose ID tokens are accepted when an app signs in with Google, comma-separated. The web client id above is always accepted.',
        },
        default: null,
        max: 1000,
        order: 9,
      },
      // ---- App sign-in tokens: what a mobile app gets from /auth/token (A-4).
      {
        key: 'security.app_token_minutes',
        type: 'number',
        title: { id: 'Umur token aplikasi (menit)', en: 'App token lifetime (minutes)' },
        note: {
          id: 'Token yang diterima aplikasi saat masuk berlaku selama ini; baku 60 menit.',
          en: 'The token an app receives at sign-in is valid this long; default 60 minutes.',
        },
        default: 60,
        min: 5,
        max: 43200,
        order: 10,
      },
      {
        key: 'security.app_token_refresh_minutes',
        type: 'number',
        title: {
          id: 'Jendela refresh token aplikasi (menit)',
          en: 'App token refresh window (minutes)',
        },
        note: {
          id: 'Selama ini setelah kedaluwarsa, aplikasi masih bisa memperpanjang tokennya tanpa masuk ulang; baku 2160 menit (36 jam).',
          en: 'For this long after expiry an app can still extend its token without signing in again; default 2160 minutes (36 hours).',
        },
        default: 2160,
        min: 0,
        max: 525600,
        order: 11,
      },
    ],
  },
  {
    section: 'logs',
    title: { id: 'Log & retensi', en: 'Logs & retention' },
    note: {
      id: 'Tabel log tidak boleh tumbuh tanpa batas. Job core.logs.retention memangkasnya setiap hari; kebijakan berlaku global.',
      en: 'Log tables must not grow without bound. The core.logs.retention job prunes them daily; the policy is global.',
    },
    order: 15,
    fields: [
      {
        key: 'logs.audit_retention_days',
        type: 'number',
        title: { id: 'Retensi audit log (hari)', en: 'Audit log retention (days)' },
        note: {
          id: 'Aksi sensitif (login, izin, konfigurasi, CRUD). Minimal 30 hari.',
          en: 'Sensitive actions (login, permissions, configuration, CRUD). At least 30 days.',
        },
        default: 365,
        min: 30,
        max: 3650,
        order: 0,
      },
      {
        key: 'logs.scheduler_runs_retention_days',
        type: 'number',
        title: { id: 'Retensi riwayat job (hari)', en: 'Job run history retention (days)' },
        default: 14,
        min: 1,
        max: 365,
        order: 1,
      },
      {
        key: 'logs.outbox_retention_days',
        type: 'number',
        title: {
          id: 'Retensi email terkirim/gagal (hari)',
          en: 'Sent/failed email retention (days)',
        },
        note: {
          id: 'Hanya baris berstatus sent atau failed; yang masih pending tidak pernah dihapus.',
          en: 'Only rows in status sent or failed; pending rows are never removed.',
        },
        default: 30,
        min: 1,
        max: 3650,
        order: 2,
      },
      {
        key: 'logs.queue_retention_days',
        type: 'number',
        title: {
          id: 'Retensi pekerjaan antrean selesai/dead (hari)',
          en: 'Finished/dead queue job retention (days)',
        },
        note: {
          id: 'Baris pending dan running tidak pernah dihapus.',
          en: 'Pending and running rows are never removed.',
        },
        default: 14,
        min: 1,
        max: 3650,
        order: 3,
      },
      {
        key: 'logs.webhook_retention_days',
        type: 'number',
        title: {
          id: 'Retensi riwayat webhook (hari)',
          en: 'Webhook delivery history retention (days)',
        },
        default: 30,
        min: 1,
        max: 3650,
        order: 4,
      },
      {
        key: 'logs.notification_retention_days',
        type: 'number',
        title: {
          id: 'Retensi notifikasi terbaca (hari)',
          en: 'Read notification retention (days)',
        },
        note: {
          id: 'Notifikasi yang sudah dibaca dihapus setelah usia ini; yang belum dibaca tidak pernah dihapus.',
          en: 'Read notifications are removed past this age; unread ones are never removed.',
        },
        default: 90,
        min: 7,
        max: 3650,
        order: 3,
      },
    ],
  },
  {
    section: 'files',
    title: { id: 'Berkas unggahan', en: 'Uploaded files' },
    note: {
      id: 'Batas unggahan. Penyimpanan (volume lokal atau S3) dipilih lewat STORAGE_DRIVER di .env — bukan di sini.',
      en: 'Upload limits. The store (local volume or S3) is chosen by STORAGE_DRIVER in .env — not here.',
    },
    order: 17,
    fields: [
      {
        key: 'files.max_size_mb',
        type: 'number',
        title: { id: 'Ukuran maksimum per berkas (MB)', en: 'Maximum size per file (MB)' },
        default: 10,
        min: 1,
        max: 500,
        order: 0,
      },
      {
        key: 'files.allowed_types',
        type: 'list',
        title: { id: 'Tipe yang diizinkan', en: 'Allowed types' },
        note: {
          id: 'MIME type, boleh pola seperti image/*; satu per baris atau dipisah koma. Isi berkas diperiksa (magic number), bukan hanya klaimnya.',
          en: 'MIME types, patterns like image/* allowed; one per line or comma-separated. File contents are sniffed, not just the claim.',
        },
        default: [
          'image/png',
          'image/jpeg',
          'image/gif',
          'image/webp',
          'image/svg+xml',
          'image/x-icon',
          'application/pdf',
          'text/plain',
          'text/csv',
        ],
        options: [],
        order: 1,
      },
    ],
  },
  {
    section: 'mail',
    title: { id: 'Email', en: 'Email' },
    note: {
      id: 'Pengiriman lewat outbox: job core.outbox.deliver mengirim tiap menit. Kolom yang kosong memakai SMTP_* / MAIL_* dari .env; tanpa keduanya, di luar production transport log dipakai.',
      en: 'Delivery goes through the outbox: core.outbox.deliver sends every minute. Empty fields fall back to SMTP_* / MAIL_* from .env; without either, outside production the log transport is used.',
    },
    order: 20,
    // Extension point 6: "send a test e-mail" beside Save. It sends ONE message straight through
    // SMTP — no outbox, no scheduler wait — so the verdict on the page is about the credentials
    // in front of the operator, for this scope (tenant or global) exactly as a real send resolves
    // them (settings, else .env). The recipient defaults to the SMTP account in effect.
    actions: [
      {
        key: 'test',
        label: { id: 'Kirim email uji', en: 'Send test e-mail' },
        endpoint: '/v1/configuration/mail/test',
        permission: 'config.edit',
        note: {
          id: 'Menguji konfigurasi yang tersimpan (bukan yang belum disimpan di formulir ini) — simpan dulu, lalu uji. Langsung lewat SMTP, tidak lewat outbox.',
          en: 'Tests the stored configuration (not unsaved edits in this form) — save first, then test. Sent straight over SMTP, not through the outbox.',
        },
        input: {
          key: 'to',
          type: 'email',
          label: { id: 'Email tujuan', en: 'Recipient' },
          placeholder: { id: 'akun SMTP', en: 'the SMTP account' },
          max: 191,
        },
      },
    ],
    fields: [
      {
        key: 'mail.from_name',
        type: 'string',
        title: { id: 'Nama pengirim', en: 'From name' },
        note: {
          id: 'Kosong = MAIL_FROM_NAME, lalu nama aplikasi.',
          en: 'Empty = MAIL_FROM_NAME, then the app name.',
        },
        default: null,
        max: 120,
        order: 0,
      },
      {
        key: 'mail.from_address',
        type: 'string',
        title: { id: 'Alamat pengirim', en: 'From address' },
        default: null,
        max: 191,
        order: 1,
      },
      {
        key: 'mail.smtp_host',
        type: 'string',
        title: { id: 'SMTP host', en: 'SMTP host' },
        default: null,
        max: 191,
        order: 2,
      },
      {
        key: 'mail.smtp_port',
        type: 'number',
        title: { id: 'SMTP port', en: 'SMTP port' },
        note: {
          id: 'Kosong = SMTP_PORT, lalu 587 (STARTTLS); 465 = TLS implisit.',
          en: 'Empty = SMTP_PORT, then 587 (STARTTLS); 465 = implicit TLS.',
        },
        default: null,
        min: 1,
        max: 65535,
        order: 3,
      },
      {
        key: 'mail.smtp_user',
        type: 'string',
        title: { id: 'SMTP user', en: 'SMTP user' },
        default: null,
        max: 191,
        order: 4,
      },
      {
        key: 'mail.smtp_password',
        type: 'secret',
        title: { id: 'SMTP password', en: 'SMTP password' },
        order: 5,
      },
      {
        key: 'mail.track_opens',
        type: 'boolean',
        title: { id: 'Lacak pembukaan & klik email', en: 'Track e-mail opens & clicks' },
        note: {
          id: 'Menyisipkan gambar pelacak 1×1 dan membungkus tombol di email HTML; hasilnya tampil di Outbox. Sinyal ini tidak pasti (proxy gambar, pemindai tautan) dan memproses data pribadi — sebutkan di kebijakan privasi bila dipakai untuk pelanggan.',
          en: 'Adds a 1×1 tracking image and wraps the button link in HTML e-mail; results show in the Outbox. The signal is approximate (image proxies, link scanners) and is personal-data processing — mention it in your privacy policy when used for customers.',
        },
        default: false,
        order: 6,
      },
    ],
  },
  {
    // Visitor analytics. Every value is public: the web shell reads them on anonymous pages to
    // decide whether to load the provider's script, and a measurement id is not a secret.
    section: 'analytics',
    title: { id: 'Analitik', en: 'Analytics' },
    note: {
      id: 'Pelacakan kunjungan halaman dan aktivitas pengguna. Halaman dasbor dikirim sebagai pola route (mis. /users/[id]), tanpa id, query, maupun data pengguna. Analitik memproses data pribadi — sebutkan di kebijakan privasi.',
      en: 'Tracking of page views and user activity. Dashboard pages are sent as route patterns (e.g. /users/[id]), without ids, query strings or user data. Analytics is personal-data processing — mention it in your privacy policy.',
    },
    order: 22,
    fields: [
      {
        key: 'analytics.enabled',
        type: 'boolean',
        title: { id: 'Aktifkan analitik', en: 'Enable analytics' },
        default: false,
        public: true,
        order: 0,
        width: 'full',
      },
      {
        key: 'analytics.provider',
        type: 'select',
        title: { id: 'Penyedia', en: 'Provider' },
        options: [
          { value: 'google', label: { id: 'Google Analytics 4', en: 'Google Analytics 4' } },
        ],
        default: 'google',
        public: true,
        order: 1,
        link: {
          href: 'https://analytics.google.com/analytics/web/',
          label: {
            id: 'Lihat data analitik di Google Analytics',
            en: 'View analytics data in Google Analytics',
          },
        },
      },
      {
        key: 'analytics.ga_measurement_id',
        type: 'string',
        title: { id: 'Measurement ID', en: 'Measurement ID' },
        note: {
          id: 'Dari Google Analytics → Admin → Aliran data, bentuknya G-XXXXXXXXXX. Analitik tidak berjalan selama ini kosong.',
          en: 'From Google Analytics → Admin → Data streams, shaped G-XXXXXXXXXX. Analytics stays off while this is empty.',
        },
        default: null,
        public: true,
        max: 32,
        pattern: 'G-[A-Z0-9]{4,20}',
        link: {
          href: 'https://support.google.com/analytics/answer/12270356',
          label: { id: 'Cara menemukan Measurement ID', en: 'How to find your Measurement ID' },
        },
        order: 2,
      },
      {
        key: 'analytics.track_public',
        type: 'boolean',
        title: { id: 'Lacak halaman publik', en: 'Track public pages' },
        default: true,
        public: true,
        order: 3,
        width: 'third',
      },
      {
        key: 'analytics.track_dashboard',
        type: 'boolean',
        title: { id: 'Lacak dasbor', en: 'Track the dashboard' },
        note: {
          id: 'Kunjungan halaman, masuk/keluar, pencarian, dan event yang dikirim modul.',
          en: 'Page views, sign-in/out, searches, and events modules send.',
        },
        default: true,
        public: true,
        order: 4,
        width: 'third',
      },
      {
        key: 'analytics.require_consent',
        type: 'boolean',
        title: { id: 'Minta persetujuan pengunjung', en: 'Ask visitors for consent' },
        note: {
          id: 'Menampilkan banner cookie; skrip analitik baru dimuat setelah pengunjung menyetujuinya. Matikan hanya bila dasar hukum lain berlaku (mis. aplikasi internal).',
          en: 'Shows a cookie banner; the analytics script loads only after the visitor agrees. Switch off only when another legal basis applies (e.g. an internal app).',
        },
        default: true,
        public: true,
        order: 5,
        width: 'third',
      },
    ],
  },
  {
    // What the mobile app reads on start-up (update prompt, maintenance switch, feature flags),
    // served anonymously by `GET /v1/remote-config` in the Firebase Remote Config template shape.
    // One mobile app per deployment: global scope only, and no value is in `/configuration/public`.
    section: 'remote_config',
    title: { id: 'Remote Config', en: 'Remote Config' },
    note: {
      id: 'Dibaca aplikasi mobile dari [{origin}/v1/remote-config]({origin}/v1/remote-config) (format Firebase Remote Config; tambahkan ?platform=ios agar update_url berisi tautan App Store). Isi REMOTE_CONFIG_CUSTOM_URL aplikasi mobile dengan alamat itu.',
      en: 'Read by the mobile app from [{origin}/v1/remote-config]({origin}/v1/remote-config) (Firebase Remote Config shape; add ?platform=ios for update_url to carry the App Store link). Put that address in the mobile app’s REMOTE_CONFIG_CUSTOM_URL.',
    },
    order: 23,
    scope: 'global',
    groups: [
      {
        key: 'version',
        title: { id: 'Versi aplikasi', en: 'App version' },
        note: {
          id: 'Nomor build adalah angka setelah + di pubspec.yaml (1.1.6+92 → 92). Di bawah nomor build minimum, pengguna wajib memperbarui; di bawah nomor build terbaru, pembaruan ditawarkan.',
          en: 'The build number is the number after + in pubspec.yaml (1.1.6+92 → 92). Below the minimum build number users must update; below the latest one an update is offered.',
        },
      },
      { key: 'store', title: { id: 'Tautan pembaruan', en: 'Update links' } },
      { key: 'extra', title: { id: 'Parameter lain', en: 'Other parameters' } },
    ],
    fields: [
      {
        key: 'remote_config.enabled',
        type: 'boolean',
        title: { id: 'Aktifkan Remote Config', en: 'Enable Remote Config' },
        note: {
          id: 'Mati = /v1/remote-config menjawab 404 dan aplikasi mobile memakai nilai bawaannya.',
          en: 'Off = /v1/remote-config answers 404 and the mobile app falls back to its built-in defaults.',
        },
        default: false,
        order: 0,
        width: 'half',
      },
      {
        key: 'remote_config.maintenance_mode',
        type: 'boolean',
        title: { id: 'Mode pemeliharaan aplikasi mobile', en: 'Mobile app maintenance mode' },
        note: {
          id: 'Parameter maintenance_mode. Terpisah dari mode pemeliharaan dasbor di Pengaturan → Aplikasi.',
          en: 'The maintenance_mode parameter. Separate from the dashboard maintenance mode under Settings → Application.',
        },
        default: false,
        order: 1,
        width: 'half',
      },
      {
        key: 'remote_config.latest_version',
        type: 'string',
        title: { id: 'Versi terbaru', en: 'Latest version' },
        note: {
          id: 'latest_version, mis. 2.1.1+127 atau 2.1.1-127.',
          en: 'latest_version, e.g. 2.1.1+127 or 2.1.1-127.',
        },
        default: null,
        max: 32,
        pattern: '[0-9]+(\\.[0-9]+){0,3}((\\+|-)[0-9]+)?',
        group: 'version',
        order: 2,
        width: 'half',
      },
      {
        key: 'remote_config.min_version',
        type: 'string',
        title: { id: 'Versi minimum', en: 'Minimum version' },
        note: { id: 'min_version, mis. 1.1.6.', en: 'min_version, e.g. 1.1.6.' },
        default: null,
        max: 32,
        pattern: '[0-9]+(\\.[0-9]+){0,3}((\\+|-)[0-9]+)?',
        group: 'version',
        order: 3,
        width: 'half',
      },
      {
        key: 'remote_config.version_number',
        type: 'number',
        title: { id: 'Nomor build terbaru', en: 'Latest build number' },
        note: {
          id: 'latest_version_number dan version.versionNumber. 0 = tidak diisi.',
          en: 'latest_version_number and version.versionNumber. 0 = not set.',
        },
        default: 0,
        min: 0,
        group: 'version',
        order: 4,
        width: 'third',
      },
      {
        key: 'remote_config.minimum_version_number',
        type: 'number',
        title: { id: 'Nomor build minimum', en: 'Minimum build number' },
        note: {
          id: 'minimum_version_number dan version.minimumVersionNumber. 0 = tidak diisi.',
          en: 'minimum_version_number and version.minimumVersionNumber. 0 = not set.',
        },
        default: 0,
        min: 0,
        group: 'version',
        order: 5,
        width: 'third',
      },
      {
        key: 'remote_config.force_update',
        type: 'boolean',
        title: { id: 'Wajib perbarui', en: 'Force update' },
        note: {
          id: 'force_update. Menyala = selama ada build yang lebih baru, pembaruan wajib walau build pengguna masih di atas minimum.',
          en: 'force_update. On = while a newer build exists, updating is mandatory even when the user’s build is above the minimum.',
        },
        default: false,
        group: 'version',
        order: 6,
        width: 'third',
      },
      {
        key: 'remote_config.update_url',
        type: 'string',
        title: { id: 'Tautan Google Play', en: 'Google Play link' },
        note: {
          id: 'update_url untuk Android (dan android_update_url).',
          en: 'update_url for Android (and android_update_url).',
        },
        default: null,
        max: 512,
        pattern: 'https://\\S+',
        group: 'store',
        order: 7,
        width: 'half',
      },
      {
        key: 'remote_config.ios_update_url',
        type: 'string',
        title: { id: 'Tautan App Store', en: 'App Store link' },
        note: {
          id: 'ios_update_url; menjadi update_url bila diminta dengan ?platform=ios. Kosong = tautan Google Play.',
          en: 'ios_update_url; becomes update_url when asked with ?platform=ios. Empty = the Google Play link.',
        },
        default: null,
        max: 512,
        pattern: 'https://\\S+',
        group: 'store',
        order: 8,
        width: 'half',
      },
      {
        key: 'remote_config.parameters',
        type: 'text',
        title: { id: 'Parameter tambahan', en: 'Additional parameters' },
        note: {
          id: 'Satu parameter per baris: nama = nilai, mis. ai_provider = internal atau widget_location_enable = false. true/false menjadi BOOLEAN, angka menjadi NUMBER, selain itu STRING. Baris berawalan # diabaikan; nama yang sama dengan parameter di atas tidak dipakai.',
          en: 'One parameter per line: name = value, e.g. ai_provider = internal or widget_location_enable = false. true/false become BOOLEAN, numbers NUMBER, anything else STRING. Lines starting with # are ignored; a name already set above is not used.',
        },
        default: null,
        max: 8000,
        group: 'extra',
        order: 9,
      },
    ],
  },
  {
    section: 'mqtt',
    title: { id: 'MQTT', en: 'MQTT' },
    note: {
      id: 'Satu klien MQTT per proses API untuk seluruh deployment: modul berlangganan topik lewat mqtt.ts dan menerbitkan lewat publish(). Berlaku tanpa restart; kolom yang kosong memakai MQTT_* dari .env.',
      en: 'One MQTT client per API process for the whole deployment: modules subscribe through mqtt.ts and publish through publish(). Applies without a restart; empty fields fall back to MQTT_* from .env.',
    },
    order: 25,
    // One broker per deployment: the section lives in the global scope only (see ConfigSectionDef.scope).
    scope: 'global',
    // Extension point 6: a round trip through the stored broker — connect, subscribe to a private
    // probe topic, publish to it, wait for the echo — so the verdict covers URL, credentials, ACL
    // and the protocol version, not only "the port answered".
    actions: [
      {
        key: 'test',
        label: { id: 'Uji koneksi', en: 'Test connection' },
        endpoint: '/v1/configuration/mqtt/test',
        permission: 'config.edit',
        note: {
          id: 'Menguji broker yang tersimpan (bukan yang belum disimpan di formulir ini) — simpan dulu, lalu uji. Satu pesan dikirim ke topik uji dan ditunggu kembali.',
          en: 'Tests the stored broker (not unsaved edits in this form) — save first, then test. One message is published to a probe topic and awaited back.',
        },
      },
    ],
    fields: [
      {
        key: 'mqtt.enabled',
        type: 'boolean',
        title: { id: 'Aktifkan klien MQTT', en: 'Enable the MQTT client' },
        note: {
          id: 'Mati = tidak ada koneksi ke broker; langganan modul tidak aktif dan publish() menjawab "disabled". Menyala = setiap instance API tersambung dan berlangganan.',
          en: 'Off = no broker connection; module subscriptions are inactive and publish() answers "disabled". On = every API instance connects and subscribes.',
        },
        default: false,
        order: 0,
      },
      {
        key: 'mqtt.url',
        type: 'string',
        title: { id: 'URL broker', en: 'Broker URL' },
        note: {
          id: 'mqtt://host:1883, mqtts://host:8883, ws://host:9001/mqtt atau wss://…. Kosong = MQTT_URL dari .env.',
          en: 'mqtt://host:1883, mqtts://host:8883, ws://host:9001/mqtt or wss://…. Empty = MQTT_URL from .env.',
        },
        default: null,
        max: 512,
        order: 1,
      },
      {
        key: 'mqtt.username',
        type: 'string',
        title: { id: 'Nama pengguna', en: 'Username' },
        note: { id: 'Kosong = MQTT_USERNAME dari .env.', en: 'Empty = MQTT_USERNAME from .env.' },
        default: null,
        max: 191,
        order: 2,
      },
      {
        key: 'mqtt.password',
        type: 'secret',
        title: { id: 'Kata sandi', en: 'Password' },
        note: { id: 'Kosong = MQTT_PASSWORD dari .env.', en: 'Empty = MQTT_PASSWORD from .env.' },
        order: 3,
      },
      {
        key: 'mqtt.protocol_version',
        type: 'select',
        title: { id: 'Versi protokol', en: 'Protocol version' },
        note: {
          id: 'MQTT 5 diperlukan agar langganan bersama ($share) membuat satu pesan diproses sekali di banyak instance. Pilih 3.1.1 hanya untuk broker lama; di sana setiap instance menerima setiap pesan.',
          en: 'MQTT 5 is required for shared subscriptions ($share) so that one message is processed once across instances. Choose 3.1.1 only for old brokers; there every instance receives every message.',
        },
        default: '5',
        options: [
          { value: '5', label: { id: 'MQTT 5 (disarankan)', en: 'MQTT 5 (recommended)' } },
          { value: '4', label: { id: 'MQTT 3.1.1', en: 'MQTT 3.1.1' } },
        ],
        order: 4,
      },
      {
        key: 'mqtt.client_id_prefix',
        type: 'string',
        title: { id: 'Awalan client id', en: 'Client id prefix' },
        note: {
          id: 'Client id tiap instance = <awalan>-<instance>. Huruf, angka, - dan _. Kosong = MQTT_CLIENT_ID_PREFIX dari .env, lalu "crk".',
          en: 'Each instance connects as <prefix>-<instance>. Letters, digits, - and _. Empty = MQTT_CLIENT_ID_PREFIX from .env, then "crk".',
        },
        default: null,
        max: 32,
        order: 5,
      },
      {
        key: 'mqtt.topic_prefix',
        type: 'string',
        title: { id: 'Awalan topik', en: 'Topic prefix' },
        note: {
          id: 'Namespace deployment ini di broker bersama, mis. "acme/prod": ditambahkan ke setiap langganan dan publish, dan dihilangkan sebelum pesan sampai ke modul. Kosong = MQTT_TOPIC_PREFIX dari .env, lalu tanpa awalan.',
          en: 'This deployment\'s namespace on a shared broker, e.g. "acme/prod": prepended to every subscription and publish, and stripped before a message reaches a module. Empty = MQTT_TOPIC_PREFIX from .env, then no prefix.',
        },
        default: null,
        max: 191,
        order: 6,
      },
      {
        key: 'mqtt.publish_events',
        type: 'boolean',
        title: { id: 'Terbitkan event inti ke broker', en: 'Publish core events to the broker' },
        note: {
          id: 'Setiap event inti (user.created, job.finished, …) diterbitkan sebagai JSON ke events/<nama event> — padanan webhook keluar untuk sistem yang mendengarkan MQTT.',
          en: 'Every core event (user.created, job.finished, …) is published as JSON to events/<event name> — the MQTT counterpart of outgoing webhooks.',
        },
        default: false,
        order: 7,
      },
    ],
  },
];

export interface RegistryField extends ConfigFieldDef {
  readonly section: string;
  readonly module: string;
}

/** Every section, core first, then modules in init order. */
export function configSections(): readonly (ConfigSectionDef & { module: string })[] {
  return [...CORE_CONFIG.map((s) => ({ ...s, module: 'core' })), ...moduleConfig].sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100),
  );
}

/** Flat field registry keyed by `key`. Unknown keys cannot be saved (E-3). */
export function configFields(): ReadonlyMap<string, RegistryField> {
  const map = new Map<string, RegistryField>();
  for (const s of configSections()) {
    for (const f of s.fields) map.set(f.key, { ...f, section: s.section, module: s.module });
  }
  return map;
}
