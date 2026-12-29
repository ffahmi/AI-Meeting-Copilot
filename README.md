# AI Meeting Copilot

Chrome Extension (Manifest V3) and Node.js (Fastify) backend for real-time speech transcription and two-way meeting translation.

Supported languages:
- English (`en-US`)
- Indonesian (`id-ID`)
- Japanese (`ja-JP`)
- Korean (`ko-KR`)
- Mandarin Chinese (`zh-CN`)
- Arabic (`ar-SA`, with automatic RTL layout)

Supported web meeting platforms (inside a Chrome tab):
- Google Meet (`meet.google.com`)
- Zoom Web (`app.zoom.us`)
- Microsoft Teams Web (`teams.microsoft.com`)
- Zoho Meeting Web (`meeting.zoho.com` / `join.zoho.com`)
- Any other Chrome tab playing audio or video (YouTube, webinars, podcasts)

---

## Repository Structure

```text
.
├── apps/
│   ├── api/            # Fastify backend, session auth, Gemini/OpenAI adapters, WebSocket gateway
│   └── extension/      # WXT + React + TypeScript Chrome Extension (Side Panel, Offscreen, AudioWorklet)
├── packages/
│   └── shared/         # Shared language constants, TypeScript types, and Zod validation schemas
├── DESIGN.md           # Visual direction, verified contrast tokens, and UI rules
├── ai-meeting-copilot-product-plan.md
├── .env.example
└── README.md
```

---

## Prerequisites

- **Node.js** `20.11` or newer (with `npm`)
- Up-to-date **Google Chrome** (supports Side Panel API and Manifest V3)
- One of the following API keys *(optional if testing in mock preview mode)*:
  - **Google Gemini API key** from https://aistudio.google.com/apikey (recommended; free tier available for testing)
  - **OpenAI API key** from https://platform.openai.com

---

## Local Installation

### 1. Install dependencies

Run from the repository root:

```bash
npm install
```

### 2. Create and configure `.env`

```bash
cp .env.example .env
```

Open `.env` and choose a mode:

**Google Gemini Live mode (recommended):**
```env
AI_PROVIDER=gemini
MOCK_MODE=false
GEMINI_API_KEY=your_gemini_api_key
GEMINI_TRANSCRIPTION_MODEL=gemini-transcribe-live-1
GEMINI_TRANSLATION_MODEL=gemini-3.5-flash-lite
SESSION_SECRET=a_random_string_at_least_32_characters
```

*(Generate a random `SESSION_SECRET` on macOS/Linux with `openssl rand -hex 32`.)*

**OpenAI Realtime mode (optional):**
```env
AI_PROVIDER=openai
MOCK_MODE=false
OPENAI_API_KEY=your_openai_api_key
OPENAI_TRANSCRIPTION_MODEL=gpt-4o-mini-transcribe
OPENAI_TRANSLATION_MODEL=gpt-4o-mini
SESSION_SECRET=a_random_string_at_least_32_characters
```

**Preview / Mock mode (no API charges):**
Leave both `GEMINI_API_KEY` and `OPENAI_API_KEY` empty, or set `MOCK_MODE=true`.

> **Gemini Free Tier privacy note:** Google AI Studio's free tier is suitable for testing and development. For confidential work or client meetings, switch to a paid tier so audio and transcripts are not used to train Google models.

### 3. Build all workspaces

```bash
npm run build
```

The built Chrome extension is written to **`apps/extension/dist/chrome-mv3`** (`dist` is used instead of a dot-prefixed folder so it stays visible by default in macOS Finder).

### 4. Start the local API server

```bash
npm run dev:api
```

The server listens on `http://127.0.0.1:3001`. Verify it in your browser:
```text
http://127.0.0.1:3001/api/v1/health
```

Confirm that the `mode` field matches your setup (`"gemini"`, `"openai"`, or `"mock"`).

> **Note:** Run `npm run dev:api` alone without appending `(http://127.0.0.1:3001)`.

### 5. Load the extension in Google Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select **`apps/extension/dist/chrome-mv3`**
5. Confirm the installed extension version is **`0.2.0`**

---

## How to Use

1. Keep `npm run dev:api` running in your terminal.
2. Open a Google Meet, Zoom Web, Microsoft Teams Web, Zoho Meeting Web, or video tab in Chrome.
3. Click the **AI Meeting Copilot** toolbar icon to open the **Side Panel**.
4. Choose your language pair at the top of the **Translate** tab or inside **Settings** (for example, `Japanese` to `Indonesian`, or `English` to `Indonesian`).
5. Click **Start listening**.
   - If Chrome opens the **Choose what to share with AI Meeting Copilot** dialog, select the meeting tab, keep **Share with tab audio** turned on, and click **Share with Audio**.
   - The video track is stopped immediately; only tab audio is processed.
6. To prepare something to say aloud, open the **Express** tab, pick the source and target languages, choose a tone (`Simple`, `Natural`, or `Professional`), enter your sentence, click **Translate**, and use **Copy sentence**.

---

## Development Commands

| Command | Purpose |
|---|---|
| `npm run dev:api` | Start the Fastify API server with watch reload for `.ts` files |
| `npm run dev:ext` | Start the WXT extension development build |
| `npm run typecheck` | Run TypeScript checks across `shared`, `api`, and `extension` |
| `npm run build` | Build `shared`, `api`, and `extension` into `dist/` |
| `npm --workspace=@copilot/extension run zip` | Package the extension as a ZIP file for distribution |
| `npm --workspace=@copilot/extension run preview:ui` | Preview the Side Panel UI standalone at `http://127.0.0.1:4173` (no tab audio capture) |

---

## Troubleshooting

### Backend still shows `Preview mode` after editing `.env`
- `tsx watch` does not automatically restart when `.env` changes.
- Press `Ctrl + C` in the backend terminal, then run `npm run dev:api` again.
- If port `3001` is still occupied by an older process, check and stop it:
  ```bash
  lsof -nP -iTCP:3001 -sTCP:LISTEN
  kill <PID>
  npm run dev:api
  ```

### Code changes do not appear in Chrome
- Run `npm run build`.
- Open `chrome://extensions` and click **Reload** on **AI Meeting Copilot**.
- Close and reopen the Side Panel.

### Translations stay stuck on `Translating to ...`
- Ensure `.env` uses `GEMINI_TRANSLATION_MODEL=gemini-3.5-flash-lite` (the default), as some other Flash models occasionally return `503 UNAVAILABLE`.
- Restart `npm run dev:api` after changing `.env`.

### Error: `Extension has not been invoked for the current page`
- Make sure Chrome loaded **`apps/extension/dist/chrome-mv3`** version **`0.2.0`** (not an older `.output` directory).
- Make sure the active tab is not a restricted Chrome page (`chrome://...`, `chrome-extension://...`, or an empty New Tab).

### Gemini Live session duration limits
- The backend enables `contextWindowCompression` (sliding window), `sessionResumption`, and `goAway` rotation so long meetings continue past the default ~15-minute audio context limit.
- Local session tokens expire after **4 hours** (after that, click **Stop listening** and **Start listening** again).

---

## Production Deployment Notes (Optional)

To run without a local server:
1. Deploy `apps/api` to a persistent Node.js host supporting long-lived WebSockets (such as **Railway**, **Fly.io**, or **Render**).
   - Configure `HOST=0.0.0.0`, `AI_PROVIDER=gemini`, `MOCK_MODE=false`, `GEMINI_API_KEY`, `SESSION_SECRET`, and `CORS_ORIGIN=chrome-extension://<EXTENSION_ID>`.
2. Add your production HTTPS origin to `host_permissions` in `apps/extension/wxt.config.ts`.
3. Rebuild the extension with production URLs:
   ```bash
   VITE_API_BASE_URL=https://api.yourdomain.com \
   VITE_WS_BASE_URL=wss://api.yourdomain.com \
   npm run build
   ```
4. Before opening access to multiple users, add user authentication (for example, Supabase Auth) and per-user usage limits to protect your API key.

---

## Privacy & Assets

- Audio and transcripts are not stored on the server by default.
- Provider API keys stay exclusively in `apps/api` via `.env` and are never bundled into the extension.
- Toolbar icons under `apps/extension/public/icon/` are temporary geometric placeholders until a final logo mark is approved (see [DESIGN.md](DESIGN.md)).
- Start audio capture only after informing meeting participants and obtaining any required consent.
