# AI Meeting Copilot

Ekstensi Google Chrome (Manifest V3) dan backend Node.js (Fastify) untuk transkripsi suara serta terjemahan rapat real-time dua arah.

Bahasa yang didukung:
- English (`en-US`)
- Indonesian (`id-ID`)
- Japanese / Jepang (`ja-JP`)
- Korean / Korea (`ko-KR`)
- Mandarin (`zh-CN`)
- Arabic / Arab (`ar-SA`, mendukung arah teks RTL)

Platform meeting yang bisa dipakai (versi web di tab Chrome):
- Google Meet (`meet.google.com`)
- Zoom Web (`app.zoom.us`)
- Microsoft Teams Web (`teams.microsoft.com`)
- Zoho Meeting Web (`meeting.zoho.com` / `join.zoho.com`)
- Tab video/audio Chrome lainnya (YouTube, webinar, podcast)

---

## Struktur Folder

```text
.
├── apps/
│   ├── api/            # Backend Fastify, autentikasi sesi, adapter Gemini/OpenAI, WebSocket
│   └── extension/      # Ekstensi Chrome WXT + React + TypeScript (Side Panel, Offscreen, AudioWorklet)
├── packages/
│   └── shared/         # Konstanta bahasa, tipe TypeScript, dan skema validasi Zod
├── DESIGN.md           # Arah visual, token warna terverifikasi, dan aturan UI
├── ai-meeting-copilot-product-plan.md
├── .env.example
└── README.md
```

---

## Prasyarat

- **Node.js** versi `20.11` atau lebih baru (dengan `npm`)
- **Google Chrome** terbaru (mendukung Side Panel API & MV3)
- Salah satu API key berikut *(opsional untuk mencoba mode preview/mock)*:
  - **Google Gemini API key** dari https://aistudio.google.com/apikey (direkomendasikan, tersedia free tier untuk uji coba)
  - **OpenAI API key** dari https://platform.openai.com

---

## Panduan Instalasi Lokal

### 1. Instal dependency

Jalankan dari root folder project:

```bash
npm install
```

### 2. Buat dan isi file `.env`

```bash
cp .env.example .env
```

Buka `.env`, lalu pilih salah satu mode:

**Mode Google Gemini Live (rekomendasi):**
```env
AI_PROVIDER=gemini
MOCK_MODE=false
GEMINI_API_KEY=isi_api_key_gemini_kamu
GEMINI_TRANSCRIPTION_MODEL=gemini-transcribe-live-1
GEMINI_TRANSLATION_MODEL=gemini-3.5-flash-lite
SESSION_SECRET=isi_string_acak_minimal_32_karakter
```

*(Untuk membuat `SESSION_SECRET` acak di macOS/Linux: `openssl rand -hex 32`.)*

**Mode OpenAI Realtime (opsional):**
```env
AI_PROVIDER=openai
MOCK_MODE=false
OPENAI_API_KEY=isi_api_key_openai_kamu
OPENAI_TRANSCRIPTION_MODEL=gpt-4o-mini-transcribe
OPENAI_TRANSLATION_MODEL=gpt-4o-mini
SESSION_SECRET=isi_string_acak_minimal_32_karakter
```

**Mode Preview / Mock (tanpa biaya API):**
Biarkan `GEMINI_API_KEY` dan `OPENAI_API_KEY` kosong, atau set `MOCK_MODE=true`.

> **Catatan privasi Gemini Free Tier:** Free tier Google AI Studio cocok untuk uji coba dan development. Untuk meeting kantor atau klien yang sensitif, aktifkan paid tier agar data audio/teks tidak digunakan untuk melatih model.

### 3. Build semua workspace

```bash
npm run build
```

Hasil build ekstensi Chrome akan dibuat di folder **`apps/extension/dist/chrome-mv3`** (folder `dist` sengaja dipakai agar langsung terlihat di Finder macOS tanpa harus menampilkan folder tersembunyi).

### 4. Jalankan server API lokal

```bash
npm run dev:api
```

Server berjalan di `http://127.0.0.1:3001`. Verifikasi di browser dengan membuka:
```text
http://127.0.0.1:3001/api/v1/health
```

Pastikan field `mode` sesuai (`"gemini"`, `"openai"`, atau `"mock"`).

> **Penting:** Jangan menyalin teks tambahan seperti `(http://127.0.0.1:3001)` ke terminal. Jalankan `npm run dev:api` saja.

### 5. Pasang ekstensi di Google Chrome

1. Buka `chrome://extensions`
2. Aktifkan **Developer mode** (pojok kanan atas)
3. Klik **Load unpacked**
4. Pilih folder **`apps/extension/dist/chrome-mv3`**
5. Pastikan versi ekstensi yang muncul adalah **`0.2.0`**

---

## Cara Menggunakan

1. Pastikan `npm run dev:api` sedang berjalan di terminal.
2. Buka tab Google Meet, Zoom Web, Microsoft Teams Web, Zoho Meeting Web, atau video di Chrome.
3. Klik ikon **AI Meeting Copilot** di toolbar Chrome untuk membuka **Side Panel**.
4. Pilih pasangan bahasa di bagian atas tab **Translate** atau di drawer **Settings** (misalnya `Japanese` ke `Indonesian`, atau `English` ke `Indonesian`).
5. Klik **Start listening**.
   - Jika Chrome menampilkan dialog **Choose what to share with AI Meeting Copilot**, pilih tab meeting tersebut, pastikan toggle **Share with tab audio** menyala, lalu klik **Share with Audio**.
   - Track video langsung dihentikan oleh ekstensi; hanya audio tab yang diproses.
6. Untuk menerjemahkan kalimat yang ingin kamu ucapkan sendiri, buka tab **Express**, pilih bahasa asal dan tujuan, pilih tone (`Simple`, `Natural`, atau `Professional`), ketik kalimat, lalu klik **Translate** dan **Copy sentence**.

---

## Perintah Development

| Perintah | Fungsi |
|---|---|
| `npm run dev:api` | Menjalankan server Fastify API dengan auto-reload untuk file `.ts` |
| `npm run dev:ext` | Menjalankan build development ekstensi WXT |
| `npm run typecheck` | Mengecek tipe TypeScript di `shared`, `api`, dan `extension` |
| `npm run build` | Build ulang `shared`, `api`, dan `extension` ke `dist/` |
| `npm --workspace=@copilot/extension run zip` | Mengemas ekstensi menjadi file ZIP untuk distribusi |
| `npm --workspace=@copilot/extension run preview:ui` | Pratinjau UI Side Panel secara mandiri di `http://127.0.0.1:4173` (tanpa capture audio tab) |

---

## Masalah Umum & Solusi

### Backend masih menampilkan `Preview mode` padahal `.env` sudah diisi
- `tsx watch` tidak otomatis restart saat file `.env` berubah.
- Hentikan server dengan `Ctrl + C`, lalu jalankan ulang `npm run dev:api`.
- Jika port `3001` masih dipakai proses lama, cek dan hentikan prosesnya:
  ```bash
  lsof -nP -iTCP:3001 -sTCP:LISTEN
  kill <PID>
  npm run dev:api
  ```

### Perubahan kode atau fitur baru tidak muncul di Chrome
- Jalankan `npm run build`.
- Buka `chrome://extensions`, klik tombol **Reload (↻)** pada kartu **AI Meeting Copilot**.
- Tutup lalu buka ulang Side Panel.

### Terjemahan stuck di `Translating to ...`
- Pastikan `.env` memakai `GEMINI_TRANSLATION_MODEL=gemini-3.5-flash-lite` (sudah menjadi default) karena beberapa model Flash lain sesekali mengalami `503 UNAVAILABLE`.
- Restart `npm run dev:api` setelah mengubah `.env`.

### Error `Extension has not been invoked for the current page`
- Pastikan ekstensi yang terpasang di `chrome://extensions` berasal dari folder **`apps/extension/dist/chrome-mv3`** versi **`0.2.0`** (bukan folder `.output` lama).
- Pastikan tab yang ingin ditangkap bukan halaman sistem Chrome (`chrome://...`, `chrome-extension://...`, atau New Tab kosong).

### Batas durasi sesi Gemini Live
- Backend sudah mengaktifkan `contextWindowCompression` (sliding window), `sessionResumption`, dan penanganan sinyal `goAway` agar sesi meeting panjang tidak terputus di sekitar menit ke-15.
- Masa berlaku token sesi lokal adalah **4 jam** (setelah itu cukup klik **Stop listening** lalu **Start listening** lagi).

---

## Catatan Deploy Live (Opsional)

Untuk menjalankan tanpa server lokal:
1. Deploy `apps/api` ke hosting Node.js persisten yang mendukung WebSocket jangka panjang (seperti **Railway**, **Fly.io**, atau **Render**).
   - Set `HOST=0.0.0.0`, `AI_PROVIDER=gemini`, `MOCK_MODE=false`, `GEMINI_API_KEY`, `SESSION_SECRET`, dan `CORS_ORIGIN=chrome-extension://<EXTENSION_ID>`.
2. Tambahkan URL HTTPS produksi ke `host_permissions` di `apps/extension/wxt.config.ts`.
3. Build ulang ekstensi dengan env produksi:
   ```bash
   VITE_API_BASE_URL=https://api.domainkamu.com \
   VITE_WS_BASE_URL=wss://api.domainkamu.com \
   npm run build
   ```
4. Jika dipakai banyak pengguna, tambahkan autentikasi pengguna (misalnya Supabase Auth) dan batas kuota agar API key tidak disalahgunakan.

---

## Privasi & Aset

- Audio dan transkrip tidak disimpan di server secara default.
- Semua API key provider disimpan hanya di backend (`apps/api` melalui `.env`), tidak pernah di dalam kode ekstensi.
- Ikon toolbar di `apps/extension/public/icon/` adalah placeholder geometris sementara sampai konsep logo final disetujui (lihat [DESIGN.md](DESIGN.md)).
- Mulai capture audio hanya setelah memberi tahu peserta rapat dan memperoleh izin yang berlaku.
