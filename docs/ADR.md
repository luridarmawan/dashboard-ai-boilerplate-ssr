# ADR — Catatan Keputusan Arsitektur

Ringkasan keputusan arsitektur yang sedang berlaku, disusun dari [`PRD.md`](./PRD.md) (v2.0) dan diperiksa terhadap kode. Dokumen ini **bukan** sumber kebenaran: kalau isinya berbeda dengan PRD, **PRD yang menang**, dan dokumen ini yang diperbaiki. Salinan yang sama disimpan sebagai ADR di graph `codebase-memory-mcp` supaya bisa dibaca agent di sesi berikutnya. Ubah keduanya bersamaan.

Tanggal penyusunan: 2026-09-26. Disusun ulang: 2026-12-02 (status SQLite dan tier dialect ditulis lengkap; daftar paket dan modul disamakan dengan repositori).

## PURPOSE

Boilerplate **dashboard admin ber-AI** yang dipakai sebagai template proyek baru. Ini bukan SaaS, bukan CMS, bukan page builder. Lima tujuannya: **API-first · SSR · Modular · Database-agnostic · Self-hosted**. Janji utamanya: modul lengkap bisa dibangun tanpa menyentuh core, bahkan dari repositori lain.

## STACK

| Lapisan | Pilihan |
|---|---|
| Runtime | Bun |
| API | Elysia + TypeBox → OpenAPI 3.1 otomatis (`apps/api`) |
| Web | SvelteKit SSR + shadcn-svelte + Tailwind (`apps/web`) |
| Klien API | Eden Treaty (typed) |
| ORM | Drizzle, skema di-generate dari deskriptor netral dialect |
| DB tier 1 | MySQL 8 (baku) · MariaDB 11 · PostgreSQL 16 — ketiganya di matriks CI |
| DB tier 2 | SQLite 3.42+ lewat `bun:sqlite` — best-effort, satu instance (lihat DATA → Tier dialect) |
| State bersama | Database (baku); Redis/Valkey opsional |
| Deploy | Docker Compose + Caddy, satu VPS (2 vCPU / 4 GB) |
| Lisensi | MIT (PRD §11.1, 2026-09-10) |

## ARCHITECTURE

Topologi (PRD §4.1): Browser → `apps/web` (SvelteKit SSR, form actions) → `apps/api` (Elysia, HTTP internal / Eden Treaty) → DB lewat Drizzle, Redis opsional, provider AI (OpenAI-compatible) + server MCP. Satu origin: `/` → web, `/v1/*` → api, `/docs` → api.

Struktur repositori:

- `apps/api` — proses Elysia berdiri sendiri: `app.ts`, `serve.ts`, `cli.ts`, `domains/` (auth, groups, mcp, …), `plugins/`, `webhooks.ts`, `queue.ts`, `retention.ts`, `generated/` (registry hasil sync).
- `apps/web` — SvelteKit. `src/lib/server/session.ts` adalah hub panggilan API (`apiFor`, `checkCsrf`, `unwrap`, `actionFailure` termasuk node dengan fan-in tertinggi di graph); `menu.ts`, `theme.ts`, `sidebar.ts`, `origin.ts`, `locale.ts`.
- `packages/` — `db` (koneksi tunggal, deskriptor, codegen, `id.ts` UUIDv7, `tenant.ts` dengan `unsafeAcrossTenants`), `auth` (sesi, token, RBAC, TOTP, OAuth, rate limit), `contracts`, `config`, `settings` (konfigurasi runtime + cache + registry route/tema), `module-kit` (kontrak, manifest, sync, events, jobs, tools, catalog), `runtime` (event bus, scheduler), `i18n`, `mail` (termasuk pelacakan engagement), `storage`, `export`, `logger`, `metrics`, `ui-theme`.
- `modules/` — `AI`, `Example`, `Pages`, `Dummy`; didaftarkan di `modules.json`.
- `scripts/` — `modules:sync`, `modgen`, dan lainnya. `.bun-create/module` — starter repo modul standalone.

Lapisan menurut graph: `db`, `contracts`, `auth`, `config`, `i18n` adalah core (fan-in tinggi, fan-out nol); `api` dan `web` adalah lapisan internal; `AI`, `Example`, `module-kit` hanya punya panggilan keluar (entry). Batas terpadat: `AI → web`, `web → i18n`, `Example → web`, `api → db`.

## PATTERNS

- **API terpisah dari web** (Keputusan A). Web adalah konsumen pertama API-nya sendiri.
- **Tidak ada token di browser** (Keputusan B). Cookie `httpOnly` `SameSite=Lax`; `load` di server memanggil API.
- **Modul dirakit saat build** (Keputusan C, G). `bun modules:sync` membaca `modules.json` dan `module.json`, lalu meng-generate registry API, web, publik, DB, menu, izin, i18n, tool, dan tema. Berkas hasil generate tidak pernah diedit tangan.
- **Kontrak modul tertutup: 19 titik perluasan** (PRD §4.5). Kebutuhan modul yang tidak terlayani berarti kontraknya yang diperbaiki, bukan core yang ditambal. Namespace: tabel `<nama>_*`, API `/v1/m/<nama>/*`, halaman `/m/<nama>/*`, izin/i18n/tema `<nama>.*`.
- **Dogfooding** (Keputusan H). `AI` dan `Example` memakai kontrak yang sama dengan modul pihak ketiga.
- **Modul lintas repo** (Keputusan L). Sumber `local` / `submodule` (baku) / `package`; `@core/*` adalah paket nyata.
- **Kontrak API dari satu definisi.** Skema TypeBox ditulis bersama route → validasi, tipe, dan OpenAPI.
- **Tema = paket presentasi** (Keputusan J, K). Token, set ikon, layout, dan aset merek; halaman menyebut `layoutVariant`, bukan id layout; resolusi di server saat SSR.
- **Konfigurasi di database** (Keputusan I). `.env` hanya untuk bootstrap; `app.landing_route` dan `app.home_route` divalidasi terhadap registry route saat disimpan.
- **MQTT: klien inti, satu per proses, sakelar di Pengaturan** (titik perluasan 18, 2026-10-11). Broker, kredensial, dan on/off di **Pengaturan → MQTT** (section ber-`scope: 'global'` — hanya lingkup global, karena satu deployment satu broker); `MQTT_*` di `.env` hanya bootstrap. Modul mendeklarasikan langganan di `mqtt.ts` dan menerbitkan lewat `publish()`; mereka tidak memegang koneksi. "Satu pesan, satu instance" dicapai lewat **shared subscription MQTT 5** (`$share/<awalan>/…`), bukan lock database — jadi MQTT 5 disarankan, 3.1.1 didukung dengan peringatan. Handler yang melempar dicatat, tidak menjatuhkan klien (G-7). Readiness ikut bergantung pada broker **hanya** bila klien diaktifkan. Yang ditolak: browser → broker langsung, koneksi per tenant, antrean publish di sisi aplikasi ([`MQTT.md`](./MQTT.md)).
- **URL konten di akar situs lewat registry permalink, bukan penangkap 404** (F-12, 2026-10-17). Modul mendaftarkan path setiap kontennya di tabel core `permalinks` (per tenant, path unik lintas modul, kanonis/redirect, live) di dalam transaksinya sendiri. Web menanyai registry dengan satu lookup untuk URL yang tidak cocok route, sebelum penangkap 404; core yang menjawab 301 untuk path lama dan ejaan longgar. Penangkap 404 (`app.not_found_route`, satu modul) dipertahankan hanya untuk bentuk URL berpola yang tidak bisa didaftarkan. Yang ditolak: setiap modul jadi "resolver" yang ditanya bergiliran (N panggilan per URL asing, slug tidak unik lintas modul, riwayat 301 per modul).
- **Mode pemeliharaan: dua sakelar, satu pintu** (E-10). `app.maintenance_mode` di database (per tenant, tanpa restart; halaman publik tetap tayang, modul mematikan fiturnya sendiri) dan `MAINTENANCE_MODE` di `.env` (seluruh deployment, untuk saat database sendiri dikerjakan). Pengecualian terikat ke **group Administrator**, bukan ke izin — izin adalah hal yang sedang diperbaiki saat pemeliharaan. Keputusan ditegakkan di API (503 `maintenance`); web hanya memilih halaman yang dirender.

## DATA

- **Isolasi tenant per kolom `client_id`** dalam satu database (Keputusan N). Filter disuntikkan repository; query lintas tenant wajib lewat `unsafeAcrossTenants()`.
- **Skema netral dialect** — deskriptor → `bun db:codegen` → `schema.mysql.ts`, `schema.pg.ts`, `schema.sqlite.ts`. SQL mentah dilarang di kode domain.
- **PK UUIDv7** dari satu fungsi di `packages/db` (Keputusan O).
- Portabilitas: timestamp UTC, enum sebagai `varchar`, JSON tidak di-query atau diindeks, uang `decimal(18,4)`, charset/collation eksplisit. Hapus lunak lewat `status_id` + `deleted_at`.
- Migrasi ter-versi (`bun db:migrate`) adalah satu-satunya jalur produksi; `db:push` khusus dev. Tiga folder migrasi: `migrations/mysql` (dipakai juga MariaDB), `migrations/pg`, `migrations/sqlite`.

### Tier dialect (PRD §4.3, §11.1)

Tier ditentukan cakupan uji, bukan preferensi. Dialect dipilih lewat `DB_DIALECT` + `DATABASE_URL`.

| Tier | Dialect | Jaminan |
|---|---|---|
| 1 — baku | MySQL 8+ | Dialect `compose.prod.yml`; seluruh suite di CI |
| 1 — diuji | MariaDB 11+ | Job CI sendiri; tidak diasumsikan ikut lolos bersama MySQL |
| 1 — diuji | PostgreSQL 16+ | Seluruh suite di CI, sejajar MySQL |
| 2 — best-effort | SQLite 3.42+ | Jalan dan lengkap, tetapi di luar matriks CI dan hanya untuk satu instance |
| 3 — terbuka | Dialect Drizzle lain | Tanpa jaminan; menambahnya berarti menambah generator di `packages/db` |

**SQLite: dialect tier 2 yang berfungsi** (2026-09-23, commit `b09ef28`).

- **Yang ada:** generator skema, driver `bun:sqlite` (`packages/db/src/dialect/sqlite-client.ts`), folder migrasi sendiri, dan target `sqlite` di `bun db:matrix` lokal (tanpa container). Skema hasil generate memuat tabel yang sama dengan MySQL dan PostgreSQL.
- **Pemetaan tipe:** PK `text(36)`; timestamp `integer` epoch milidetik dengan default `unixepoch('subsec')` (alasan batas 3.42+); JSON `text`; uang `text`, bukan `NUMERIC` yang affinity-nya mengubah desimal jadi float; boolean `integer`.
- **Koneksi:** `PRAGMA foreign_keys = ON` (tanpanya setiap `onDelete` di deskriptor diabaikan diam-diam) dan `journal_mode = WAL`. `DATABASE_URL` wajib berskema, mis. `file:./data/app.db`; path relatif diselesaikan terhadap akar proyek, dan penguraiannya tidak memakai `new URL()`.
- **Yang tidak setara:**
  - **Satu penulis.** Bukan untuk multi-instance (`--scale api=N`).
  - **Tanpa backup terjadwal.** `deploy/backup.sh` memakai `mysqldump`/`pg_dump`, bukan snapshot berkas.
  - **Tanpa transaksi di `inTenantTransaction()`.** `bun:sqlite` tidak bisa menahan transaksi melewati `await`, jadi pernyataan dijalankan berurutan; tulis yang gagal di tengah tidak dibatalkan (`packages/db/src/transaction.ts`).
  - **Di luar CI.** Matriks `db-matrix` di `.github/workflows/ci.yml` hanya MySQL, MariaDB, dan PostgreSQL, dan suite integrasi CI berjalan dengan `DB_DIALECT=mysql`. Klaim PRD bahwa suite integrasi lolos di SQLite berasal dari jalan lokal, tidak dijaga setiap push.
- **Untuk apa:** demo dan pengembangan, **bukan produksi** (ditegaskan pemilik 2026-12-02). Urutan dialect yang dipakai: MySQL/MariaDB, lalu PostgreSQL, lalu SQLite. Yang ditolak: menaikkannya ke tier 1 tanpa job CI sendiri, dan memakainya di balik `--scale`.

## DEPLOYMENT

Self-hosted, lokal atau VPS. Caddy baku, Nginx sebagai alternatif (Keputusan D); satu domain, satu origin (Keputusan E); proses stateless (Keputusan F); Redis opsional, database sebagai backing store baku (Keputusan M). Job terjadwal mengambil lock lewat database supaya `--scale api=3` tidak menjalankannya berkali-kali. Penskalaan mendatar mensyaratkan dialect tier 1; SQLite hanya satu instance. Detail di [`DEPLOY.md`](./DEPLOY.md).

## CONSTRAINTS

Pantangan desain (PRD §1.3) — pelanggaran adalah cacat:

1. Tidak ada state bersama di memori proses; adapter memori menolak start di production.
2. Rahasia tidak pernah masuk bundle klien; hanya `PUBLIC_*`.
3. Satu instance koneksi DB, diekspor dari `packages/db`.
4. SSR wajib; alur inti jalan tanpa JavaScript.
5. Kontrak API bukan turunan; tidak ada dokumen API manual.
6. CSRF di semua endpoint yang mengubah state; endpoint publik lewat allowlist. Allowlist itu hanya bisa diisi modul untuk route miliknya (`csrf-exempt.ts`, titik perluasan 17), dan request ke route itu selalu anonim — cookie sesi diabaikan, route memverifikasi pemanggilnya sendiri.
7. Skema netral dialect; SQL mentah dilarang di kode domain.
8. Registrasi modul simetris lewat satu `bun modules:sync`.

Target yang mengikat: TTFB < 200 ms p95 · API p95 < 150 ms · JS awal < 150 KB (dashboard) / < 60 KB (landing) · Lighthouse ≥ 90 · WCAG 2.1 AA di setiap tema · stack idle < 1,5 GB RAM.

## OPEN QUESTIONS

Dari PRD §11.2: pemilik registry harga model AI; aset merek per tema; gaya landing page `Example` (company profile vs e-commerce).
