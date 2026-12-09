# SkyyStream

SkyyStream adalah aplikasi streaming all-in-one berbasis **Next.js**: film & series (katalog IDLIX, diperkaya metadata TMDB) dan **TV Live** (playlist M3U + gateway, termasuk channel DASH/ClearKey). Player film/series memakai **HLS/MP4** dengan kontrol kustom, sedangkan TV Live memakai **Shaka Player** (HLS & DASH) dengan proxy token.

> Proyek ini hanya untuk pembelajaran. Konten dan sumber stream sepenuhnya milik penyedia masing-masing.

---

## Daftar Isi

- [Fitur](#fitur)
- [Stack](#stack)
- [Arsitektur Singkat](#arsitektur-singkat)
- [Struktur Folder](#struktur-folder)
- [Prasyarat](#prasyarat)
- [Instalasi](#instalasi)
- [Environment Variables](#environment-variables)
- [Script NPM](#script-npm)
- [Alur Film & Series](#alur-film--series)
- [Alur TV Live](#alur-tv-live)
- [Daftar Route](#daftar-route)
- [Update Katalog](#update-katalog)
- [Catatan Sesi IDLIX](#catatan-sesi-idlix)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

---

## Fitur

- Beranda, jelajahi, pencarian, halaman detail film/series, dan halaman tonton.
- Player film/series: HLS (`hls.js`), MP4 native, pemilih kualitas, subtitle, fullscreen.
- TV Live: daftar 500+ channel, pencarian & kategori, multi-server per channel.
- Dukungan HLS, DASH, dan DASH ClearKey (via `shaka-player`).
- Proxy internal untuk manifest/segmen HLS, MPD DASH, dan subtitle (menghindari CORS & hotlink block).
- Katalog offline (`public/idlix-data/catalog.json`) + scraper berkala.
- UI responsif desktop & mobile dengan Tailwind CSS v4 dan token desain di `app/globals.css`.

---

## Stack

| Bagian | Teknologi |
|---|---|
| Framework | Next.js `16.5.0` (App Router, Turbopack) |
| UI | React `19.3.1`, Tailwind CSS `v4`, `lucide-react` |
| Player film/series | `hls.js` |
| Player TV Live | `shaka-player` |
| Bahasa | TypeScript |
| Scraping katalog | Node.js script (`scripts/`) + `curl` |

---

## Arsitektur Singkat

```
Browser
  │
  ├── Halaman (app/**/page.tsx)
  │      └── komponen (components/**)
  │
  ├── /api/catalog/*     → lib/film/catalog.ts → IDLIX / TMDB / catalog.json
  ├── /api/stream/[slug] → lib/film/idlix.ts    → login IDLIX → play-info → claim → redeem
  ├── /api/subtitle      → proxy + normalisasi VTT/SRT
  │
  ├── /api/channels      → lib/live/channels.ts → playlist M3U + gateway
  ├── /api/source        → lib/live/dash.ts     → URL sumber + token proxy + DRM
  └── /api/proxy-live    → lib/live/proxy.ts    → proxy manifest/segmen TV Live
```

Prinsipnya: **backend Next.js menjadi perantara** ke sumber eksternal. Browser tidak pernah memanggil IDLIX/majorplay/CDN secara langsung, sehingga header, cookie, dan referer bisa diatur server-side.

---

## Struktur Folder

```
app/
├── page.tsx                  # Beranda
├── jelajahi/                 # Katalog + filter
├── pencarian/                # Pencarian
├── film/[slug]/              # Detail film/series
├── tonton/[slug]/            # Halaman nonton (player)
├── tv/                       # TV Live
├── network/                  # Info jaringan/channel
├── masuk/ daftar/ akun/      # UI akun (lokal)
├── globals.css               # Token desain + utilitas
└── api/
    ├── catalog/              # browse, search, stats, detail, episodes
    ├── stream/[slug]/        # Resolve stream film/series
    ├── subtitle/             # Proxy subtitle → VTT
    ├── proxy/                # Proxy manifest HLS film
    ├── channels/             # Daftar channel TV
    ├── source/               # Sumber stream channel TV
    └── proxy-live/           # Proxy manifest/segmen TV Live

components/
├── player/video-player.tsx   # Player film/series (HLS/MP4 + kontrol)
├── tv/                       # Shell & player TV Live (port RereTV)
├── nav/                      # Header desktop & shell mobile
├── media-card.tsx            # Kartu poster
└── site-chrome.tsx           # Kerangka halaman

lib/
├── film/
│   ├── idlix.ts              # Login, detail, play-info/claim/redeem, cache stream
│   ├── catalog.ts            # Agregasi katalog (IDLIX + TMDB)
│   ├── tmdb.ts               # Metadata TMDB
│   └── media.ts              # Helper URL gambar/poster
├── live/
│   ├── channels.ts           # Parse playlist, kategori, cache channel
│   ├── m3u.ts                # Parser M3U
│   ├── gateway.ts            # Gateway token channel internal
│   ├── dash.ts               # Susun sumber + proxy + DRM
│   ├── drm.ts                # ClearKey / header parse
│   ├── proxy.ts              # Token & URL proxy TV Live
│   └── format.ts             # Util format
└── app/
    ├── api.ts                # Client fetcher
    └── types.ts              # Tipe response

scripts/
├── scrape-catalog.js         # Scraper katalog (IDLIX + TMDB)
├── cron-scrape.js            # Jalankan scrape tiap 6 jam
└── idlix_play.py             # (Legacy) solver Turnstile — tidak dipakai alur utama

public/
├── idlix-data/catalog.json   # Katalog hasil scrape
├── fonts/
└── skyy-logo.png
```

---

## Prasyarat

- **Node.js 20+** dan npm
- **curl** tersedia di PATH

`curl` dipakai backend (`lib/film/idlix.ts`) untuk login dan mengakses IDLIX dengan cookie jar. Di Windows, `curl.exe` sudah tersedia di Windows 10/11. Di Linux/macOS biasanya sudah ada.

---

## Instalasi

```bash
git clone https://github.com/reytoyogassky/skyystream.git
cd skyystream
npm install
cp .env.example .env.local
# isi nilai di .env.local (lihat bagian Environment Variables)
npm run dev
```

Buka `http://localhost:3000`.

Build produksi:

```bash
npm run build
npm start
```

---

## Environment Variables

Salin `.env.example` → `.env.local`. File `.env.local` **tidak** ikut di-commit.

| Variabel | Wajib | Keterangan |
|---|---|---|
| `IDLIX_EMAIL` | ✅ untuk film/series | Email akun IDLIX. Playback film/series memerlukan login akun. |
| `IDLIX_PASSWORD` | ✅ untuk film/series | Password akun IDLIX. Bungkus dengan tanda kutip jika mengandung `#`. |
| `IDLIX_BASE_URL` | opsional | Override domain IDLIX (default `https://z3.idlixku.com`). |
| `TMDB_API_TOKEN` | opsional | Bearer token TMDB untuk metadata/poster. |
| `TMDB_API_KEY` | opsional | Alternatif API key TMDB. |
| `FAAETV_GATEWAY_BASE` | opsional | Base gateway internal TV Live. |
| `FAAETV_GATEWAY_SECRET` | opsional | Secret gateway internal TV Live. |
| `PROXY_SECRET` | disarankan | Secret penandatanganan token URL proxy TV Live. |

Contoh `.env.local`:

```env
IDLIX_EMAIL=email@contoh.com
IDLIX_PASSWORD="password#anda"
TMDB_API_TOKEN=
PROXY_SECRET=ganti-dengan-string-acak-panjang
```

> Jangan pernah menulis kredensial di kode atau commit. Jika terlanjur, ganti password dan hapus dari riwayat git.

---

## Script NPM

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Jalankan dev server (Turbopack) di port 3000. |
| `npm run build` | Build produksi. |
| `npm start` | Jalankan hasil build. |

---

## Alur Film & Series

1. **Katalog** — `lib/film/catalog.ts` menggabungkan data IDLIX dan metadata TMDB. Daftar utama diambil dari `public/idlix-data/catalog.json`; detail/episode bisa live dari IDLIX.
2. **Halaman tonton** — `/tonton/[slug]` memanggil `/api/stream/[slug]`.
3. **Resolusi stream** (`lib/film/idlix.ts`):
   - `ensureIdlixSession()` login ke `/api/auth/login` (atau refresh sesi tersimpan) memakai cookie jar di temp.
   - Ambil `play-info` untuk movie/episode → dapat `gateToken`.
   - `claim` sesi tonton → `redeem` → dapat URL stream (biasanya manifest majorplay) + daftar subtitle.
4. **Cache** — hasil stream di-cache in-memory; `?renew=1` memaksa ambil ulang.
5. **Player** — `components/player/video-player.tsx` memutar HLS via `hls.js` atau MP4 native, dengan menu kualitas/subtitle.
6. **Subtitle** — URL subtitle diproxy dan dinormalisasi ke VTT lewat `/api/subtitle?url=...`.

Parameter penting:

- Movie: `/api/stream/<slug>`
- Series: `/api/stream/<slug>?type=tv&episodeId=<id>`
- Paksa perbarui: tambahkan `&renew=1`

Status error:

| Status | Arti |
|---|---|
| `403 login_required` | Login IDLIX gagal / kredensial kosong. |
| `403 verification_required` | IDLIX meminta verifikasi tambahan. |
| `502 stream_failed` | Sumber tidak ditemukan / gagal resolve. |

---

## Alur TV Live

1. **Channel** — `lib/live/channels.ts` mengunduh playlist M3U (`PLAYLISTS`) + gateway, mem-parse, mengelompokkan kategori, lalu cache in-memory.
2. **Daftar channel** — `/api/channels` mengembalikan channel dan sumber (tanpa URL asli sensitif).
3. **Pilih sumber** — `/api/source?c=<channelId>&s=<index>` menyusun:
   - tipe (`hls`/`dash`/`auto`),
   - `originalUrl`,
   - `proxyUrl` (manifest),
   - `proxyPrefix` (untuk segmen),
   - metadata DRM.
4. **Proxy** — `lib/live/proxy.ts` membuat token bertanda tangan (`PROXY_SECRET`) berisi host, header upstream, referer, dan expiry. `/api/proxy-live` memvalidasi token lalu meneruskan request ke CDN.
5. **Player** — `components/live/live-player.tsx` memakai Shaka Player:
   - HLS via Shaka/native,
   - DASH ClearKey memakai `clearKeys` dari `lib/live/drm.ts`,
   - request filter mengarahkan segmen ke prefix proxy.
6. **Fallback** — jika server gagal, player mencoba sumber/server berikutnya.

Untuk channel DASH terenkripsi, `lib/live/dash.ts` membaca `ContentProtection`/`default_KID` dan mencocokkan key ClearKey dari metadata gateway.

---

## Daftar Route

### Halaman

| Route | Keterangan |
|---|---|
| `/` | Beranda |
| `/jelajahi` | Katalog + filter |
| `/film/[slug]` | Detail film/series |
| `/tonton/[slug]` | Player film/series |
| `/tv` | TV Live |
| `/network` | Info jaringan/channel |
| `/pencarian` | Pencarian |
| `/masuk`, `/daftar`, `/akun` | UI akun (lokal, tanpa backend auth) |

### API

| Route | Method | Keterangan |
|---|---|---|
| `/api/catalog/browse` | GET | Daftar katalog (filter/sort/page). |
| `/api/catalog/search` | GET | Pencarian katalog. |
| `/api/catalog/stats` | GET | Statistik katalog. |
| `/api/catalog/[slug]` | GET | Detail film/series. |
| `/api/catalog/[slug]/episodes` | GET | Season & episode series. |
| `/api/prefetch/[slug]` | GET | Prefetch stream (pemanasan cache). |
| `/api/stream/[slug]` | GET | Resolve URL stream film/series. |
| `/api/subtitle` | GET | Proxy + normalisasi subtitle. |
| `/api/proxy` | GET | Proxy manifest HLS film. |
| `/api/channels` | GET | Daftar channel TV Live. |
| `/api/source` | GET | Sumber stream channel (`c`, `s`). |
| `/api/proxy-live` | GET | Proxy manifest/segmen TV Live. |

---

## Update Katalog

Katalog dibaca dari `public/idlix-data/catalog.json`. Untuk memperbarui:

```bash
# gabungkan / perbarui (default)
node scripts/scrape-catalog.js

# ganti seluruh katalog
node scripts/scrape-catalog.js --fresh

# pratinjau tanpa menulis
node scripts/scrape-catalog.js --dry-run

```

Scraper membutuhkan `curl` dan (opsional) `TMDB_API_TOKEN`/`TMDB_API_KEY` untuk poster/backdrop. Jalankan berkala otomatis:

```bash
node scripts/cron-scrape.js   # scrape jika katalog lebih tua dari 6 jam
```

---

## Catatan Sesi IDLIX

- Playback film/series **wajib login akun IDLIX**. Tidak ada lagi jalur solver Turnstile di alur utama.
- Akun IDLIX punya batas sesi aktif (umumnya 4). Saat login, aplikasi mengirim `replaceExistingSessions: true` agar server mengakhiri sesi lama alih-alih menolak dengan `AUTH_DEVICE_LIMIT_REACHED`.
- Konsekuensinya, login baru dari aplikasi bisa mengeluarkan sesi di browser/perangkat lain.
- Cookie sesi disimpan di file temp (`skyy-idlix-auth-jar.txt`) dan di-refresh otomatis (TTL ±10 menit). Jangan hapus file itu saat aplikasi berjalan agar tidak perlu login ulang.
- `scripts/idlix_play.py` adalah kode lama (solver Turnstile) dan tidak dipakai oleh alur playback saat ini.

---

## Deployment

Karena aplikasi bergantung pada **`curl`**, **cookie jar file**, dan **cache in-memory**, disarankan deploy di server/VPS Node.js yang persisten (mis. `npm run build && npm start` di belakang reverse proxy), bukan di platform serverless yang membatasi filesystem/proses.

Checklist produksi:

1. Set `PROXY_SECRET` dengan string acak panjang.
2. Set `IDLIX_EMAIL`/`IDLIX_PASSWORD` sebagai secret environment.
3. Pastikan `curl` tersedia di container/host.
4. Sediakan disk/temp yang writable untuk cookie jar.
5. Reverse proxy (Nginx/Caddy) untuk HTTPS.

---

## Troubleshooting

| Gejala | Penyebab & solusi |
|---|---|
| `403 login_required` | `IDLIX_EMAIL`/`IDLIX_PASSWORD` salah/kosong, atau sesi gagal. Periksa `.env.local`, lalu restart dev server. |
| `409 AUTH_DEVICE_LIMIT_REACHED` (saat tes manual) | Slot sesi penuh. Login aplikasi sudah memakai `replaceExistingSessions`, atau logout perangkat lain. |
| `502 stream_failed` / `movie not found` | Slug bukan milik IDLIX atau judul belum tersedia. Coba slug IDLIX lain. |
| Subtitle tidak muncul | URL subtitle diblokir/format aneh. Cek `/api/subtitle?url=...` langsung. |
| TV Live hitam / error DRM | Channel butuh ClearKey/gateway. Pastikan `FAAETV_GATEWAY_*` dan `PROXY_SECRET` benar. |
| Proxy TV 401/403 | Token kedaluwarsa atau `PROXY_SECRET` berubah. Muat ulang channel. |
| Perubahan `.env.local` tidak terbaca | Restart `npm run dev`. |
| `curl` not found | Pasang curl dan pastikan ada di PATH. |

---

## Lisensi

Tidak ada lisensi khusus; gunakan untuk pembelajaran. Semua merek, konten, dan sumber stream milik pemiliknya masing-masing.

## Auto-deploy (VPS)

Setiap push ke branch `main` otomatis ditarik server setiap menit lewat cron `/usr/local/bin/skyystream-deploy.sh`: `git reset --hard origin/main`, `npm ci`, `npm run build`, lalu `pm2 restart skyystream`. Log ada di `/var/log/skyystream-deploy.log`.
