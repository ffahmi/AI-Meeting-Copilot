# AI Meeting Copilot: Design System & Visual Direction

**Version:** 1.0 (MVP)
**Surface:** Chrome Extension Side Panel (Manifest V3) and compact Popup trigger
**Status:** Ready for implementation (pending user approval on logo mark; wordmark placeholder active)

> Reading this as: calm real-time caption and phrasing companion for Indonesian remote workers in English-language Google Meet calls, in a broadcast-caption editorial utility style, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

---

## 1. Identity & Dials

### Concept: Quiet Caption Desk

A meeting assistant sits open beside a live video call for 30 to 90 minutes. Flashy gradients, glowing orbs, or dashboard chrome compete with the speaker's face and slow down reading. This interface borrows its discipline from broadcast closed-caption monitors and modern editorial typography: matte paper-like surfaces, crisp two-tier bilingual reading pairs, and one restrained accent color reserved for primary controls and active focus.

Swapping the name out should still leave an unmistakable tool built for live bilingual reading in a narrow browser sidebar.

### Liveliness Dials

| Dial | Value | Reason |
|---|---|---|
| **ENERGY** | `1` (Calm) | The panel stays peripheral to Google Meet; users scan it in short glances while staying engaged in conversation. |
| **RHYTHM** | `2` (Balanced) | The Translate stream (vertical two-tier reading feed) contrasts deliberately with the Express workspace (structured composer + result surface) and the compact single-row utility header. |
| **MOTION** | `1` (Subtle) | Only hover/press states and brief single-shot transitions (150 to 200ms) for tab switches, copied confirmation, and incoming completed segments. Zero endless pulses, bounces, or floating loops. |

### Identity Motif

1. **Split-register transcript pair:** Each spoken turn places the original English line directly above its Indonesian translation. English is smaller, lighter, and secondary; Indonesian is larger, higher contrast, and set in `Plus Jakarta Sans` so the eye lands directly on meaning.
2. **Broadcast status bar:** While audio capture runs, the header displays a solid non-glowing red indicator dot beside the literal word `Listening` and a tabular elapsed timer (`00:04:12`). No pulsing rings or decorative status dots on idle headings.

### Logo & Visual Assets (R-23)

No final app icon or brand mark has been approved yet.
- Header identity uses a clean text wordmark: `AI Meeting Copilot` (`Plus Jakarta Sans`, 600 weight, tight tracking).
- Browser extension toolbar icon uses a temporary geometric placeholder marked for replacement once the user approves a final icon concept.
- No stock illustrations, avatars, or decorative hero graphics appear inside the Side Panel.

---

## 2. Color System (R-01, R-21, R-25, R-29, R-34)

The active palette stays strictly within two neutral surface families plus **one deliberate accent** (Deep Signal Teal). Teal is chosen to stay visually distinct from Google Meet's bright blue/green call controls and from generic AI blue-purple gradients.

Both **Light Mode** (warm stone paper, reduces glare beside mixed video grids) and **Dark Mode** (deep charcoal slate, matches dark Google Meet stages) ship together with a working theme toggle persisted in `chrome.storage.local`. Initial default follows `prefers-color-scheme`.

### Light Theme Tokens

| Token | Hex | Role | Contrast Verified |
|---|---|---|---|
| `--bg-canvas` | `#F7F6F2` | Side panel background | Base |
| `--bg-surface` | `#FFFFFF` | Active cards, Express composer, input fields | Base |
| `--bg-recessed` | `#EFECE6` | Hover rows, partial/provisional transcript strip, inactive segmented controls | Base |
| `--text-primary` | `#1A1D21` | Indonesian translations, Express English output, headings, active labels | `15.64:1` on canvas, `16.91:1` on surface, `14.34:1` on recessed |
| `--text-secondary` | `#4F5660` | English source transcript, supporting copy, inactive tabs | `6.86:1` on canvas, `6.29:1` on recessed |
| `--text-muted` | `#5D6570` | Timestamps, helper notes (use `#59616C` on recessed) | `5.45:1` on canvas, `5.90:1` on surface (`5.31:1` recessed) |
| `--border-subtle` | `#D4CFC7` | Structural hairline dividers only (never sole boundary for controls) | Decorative divider |
| `--border-control` | `#7A7F87` | Input outlines, secondary buttons, toggle tracks | `3.73:1` on canvas, `4.03:1` on surface (PASS non-text `3.0:1`) |
| `--accent` | `#0E6B6B` | Primary button fill, active tab underline, focus ring | `5.82:1` on canvas, `6.30:1` on surface |
| `--accent-hover` | `#0A5454` | Primary button hover/pressed | `8.72:1` with `#FFFFFF` text |
| `--accent-ink` | `#FFFFFF` | Text/icon on `--accent` fill | `6.30:1` on `--accent` |
| `--accent-soft` | `#E5F2F2` | Selected tone chip background | `7.28:1` with `#0B5757` text |
| `--accent-soft-ink` | `#0B5757` | Text inside `--accent-soft` | `7.28:1` on `--accent-soft` |

### Dark Theme Tokens

| Token | Hex | Role | Contrast Verified |
|---|---|---|---|
| `--bg-canvas` | `#121417` | Side panel background | Base |
| `--bg-surface` | `#1A1D22` | Active cards, Express composer, input fields | Base |
| `--bg-recessed` | `#22262C` | Hover rows, partial/provisional transcript strip, inactive segmented controls | Base |
| `--text-primary` | `#F0EEE9` | Indonesian translations, Express English output, headings, active labels | `15.91:1` on canvas, `14.57:1` on surface, `13.11:1` on recessed |
| `--text-secondary` | `#B8BDC4` | English source transcript, supporting copy, inactive tabs | `9.77:1` on canvas, `8.04:1` on recessed |
| `--text-muted` | `#9AA2AD` | Timestamps, helper notes | `7.16:1` on canvas, `6.55:1` on surface, `5.90:1` on recessed |
| `--border-subtle` | `#2D323A` | Structural hairline dividers only | Decorative divider |
| `--border-control` | `#6E7782` | Input outlines, secondary buttons, toggle tracks | `4.06:1` on canvas, `3.72:1` on surface (PASS non-text `3.0:1`) |
| `--accent` | `#45B8B4` | Primary button fill, active tab underline, focus ring | `7.70:1` on canvas, `7.06:1` on surface |
| `--accent-hover` | `#5CCAC6` | Primary button hover/pressed | `9.01:1` with `#0D1B1B` text |
| `--accent-ink` | `#0D1B1B` | Text/icon on `--accent` fill | `7.37:1` on `--accent` |
| `--accent-soft` | `#163030` | Selected tone chip background | `7.91:1` with `#75D2CE` text |
| `--accent-soft-ink` | `#75D2CE` | Text inside `--accent-soft` | `7.91:1` on `--accent-soft` |

### Functional Status Tokens (State Signals Only)

Every status color must appear paired with a literal text label (and optional icon), never as color alone.

| State | Light FG / Tint | Verified Ratio | Dark FG / Tint | Verified Ratio |
|---|---|---|---|---|
| **Listening** (active audio capture) | `#C83E2B` on `#F7F6F2` | `4.65:1` | `#F06A57` on `#121417` | `6.07:1` |
| **Paused / Reconnecting** | `#8C5A00` on `#FDF4E3` (canvas `5.43:1`) | `5.37:1` | `#E3B34C` on `#2B2313` (canvas `9.51:1`) | `8.00:1` |
| **Error** | `#A92B24` on `#FBECEB` (canvas `6.35:1`) | `5.98:1` | `#F27B74` on `#2E1A1A` (canvas `6.91:1`) | `6.15:1` |
| **Success** (e.g., `Copied`) | `#1E6B45` on `#E8F5EE` (canvas `5.99:1`) | `5.77:1` | `#5CC48B` on `#162920` (canvas `8.54:1`) | `7.09:1` |

### Surface Restraint (R-07, R-10, R-12, R-13)

- **No gradients** on backgrounds, buttons, or headers. Hierarchy comes from solid surface shifts (`canvas` vs `surface` vs `recessed`) and typography.
- **No background grids, dot patterns, or noise textures.** Flat matte surfaces keep bilingual captions scannable.
- **No glassmorphism** (`backdrop-filter`) on the panel, cards, or tabs. One exception permitted only for a floating "Jump to latest" pill overlay over scrolled transcript text if needed for legibility, using a solid or 94%-opacity surface with border instead of heavy blur.
- **No glow effects** on buttons, dots, borders, or badges.
- **Shadows:** Flat by default. Elevation shadow is reserved only for the Settings popover/drawer and the floating "Jump to latest" button so they separate clearly from scrolling transcripts (`0 4px 16px rgba(18, 20, 23, 0.12)` in light; `0 6px 20px rgba(0, 0, 0, 0.45)` in dark).

---

## 3. Typography (R-06)

Bundle fonts locally with `@fontsource/plus-jakarta-sans` and `@fontsource/ibm-plex-sans` so Chrome Extension CSP blocks nothing and zero external requests delay first paint (R-40).

| Role | Font Family | Reason |
|---|---|---|
| **Primary UI & Indonesian translation** | `Plus Jakarta Sans`, `system-ui`, sans-serif | Open counters and clear word shapes make Indonesian text fast to scan at narrow sidebar widths; purposeful connection to the Indonesian remote-worker audience. |
| **Source English transcript & metadata** | `IBM Plex Sans`, `system-ui`, sans-serif | Slightly narrower humanist-grotesque rhythm visually separates the spoken English source from the translated Indonesian reading line without resorting to harsh monospace. |
| **Timestamps & elapsed timer** | `IBM Plex Sans` with `font-variant-numeric: tabular-nums` | Digits stay vertically aligned during live ticks without switching to terminal monospace aesthetics. |

### Type Scale (User-Selectable Transcript Size)

UI chrome stays fixed in `rem` (respecting 200% browser zoom). Only the transcript reading tier responds to the Settings preference (`Small` / `Medium` / `Large`):

| Element | Size / Line-Height | Weight | Notes |
|---|---|---|---|
| Wordmark (Panel H1) | `0.9375rem` (15px) / `1.3` | 600 | Tight `-0.01em` tracking, sentence case |
| Tab label | `0.875rem` (14px) / `1.2` | 600 active / 500 idle | Sentence case, never all-caps |
| Button label | `0.875rem` (14px) / `1.2` | 600 | Concise action verbs |
| Transcript English (source) | `0.8125rem` (13px) / `1.45` (`Small` 12px / `Large` 14px) | 400 | `--text-secondary` |
| Transcript Indonesian (primary) | `0.9375rem` (15px) / `1.5` (`Small` 14px / `Large` 17px) | 500 | `--text-primary` |
| Express Indonesian input | `0.9375rem` (15px) / `1.5` | 400 | Comfortable drafting size |
| Express English result | `1.0625rem` (17px) / `1.5` | 500 | Largest reading size because the user reads it aloud |
| Timestamps & helper labels | `0.75rem` (12px) / `1.4` | 500 | `--text-muted`, `tabular-nums` for times |

Avoid all-caps micro-labels with wide letter spacing (e.g., no `TRANSCRIPT`, `OUTPUT`, `TONE`). Use natural sentence case (`Original English`, `Indonesian`, `Tone`, `Session controls`).

---

## 4. Layout, Spacing & Breakpoints (R-03, R-05, R-11)

### Base Grid & Radius Scale

- Spacing unit: `4px` (`0.25rem`).
- Side panel padding: `12px` at compact widths (`< 400px`), `16px` at standard widths (`>= 400px`).
- Border radius hierarchy (deliberate, not pill-everything):
  - Panels, cards, transcript segments: `8px` (`--radius-md`)
  - Buttons, inputs, textareas, tone selector segments: `6px` (`--radius-sm`)
  - Live status dot only: `9999px` (functional circle)
  - Never use pill shapes for cards, inputs, or section headers.

### Chrome Side Panel Width States

Chrome lets users resize the Side Panel freely. Layout adapts cleanly without horizontal scrolling or clipped text:

| State | Width Range | Layout Rules |
|---|---|---|
| **Compact** | `320px - 399px` | 12px side padding. Header shows wordmark + compact Settings/Theme buttons. Session controls stack primary action full-width above secondary Pause/Stop row when needed. Minimum `44px` hit height on all buttons and tabs. |
| **Standard** | `400px - 520px` | 16px side padding. Session controls sit inline with readable text labels. Express tone selector renders as a single 3-segment control (`Simple`, `Natural`, `Professional`). |
| **Wide** | `521px+` | Reading feed centers at `max-width: 62ch` so lines never stretch too wide to scan. Above `640px`, Express composer switches to two columns (Indonesian input left, English result right). |

No `overflow: hidden` on text containers. Long words and URLs wrap cleanly (`overflow-wrap: anywhere`). At 200% browser zoom, controls wrap to a second line rather than clipping.

### Structural Anatomy (Content-Driven, C-3)

The Side Panel contains zero marketing chrome, zero stats row, zero fake activity feed, and zero decorative sidebar:

1. **Sticky top utility header (compact, ~52px):**
   - Left: `AI Meeting Copilot` wordmark (`h1`) and active session status line (`Idle`, `Listening 00:04:12`, `Paused`, `Reconnecting`).
   - Right: Theme toggle button (`aria-label`) and Settings button (`aria-label`).
2. **Primary tab bar (2 real tabs):**
   - `Translate` (live inbound English -> Indonesian)
   - `Express` (outbound Indonesian -> English text composer)
   - Clear active bottom hairline in `--accent` (`2px` solid). Never add tabs for unbuilt features (R-24).
3. **Scrollable main canvas (`<main>`):**
   - **Translate tab:** Ordered vertical list of split-register transcript pairs separated by hairline dividers (`--border-subtle`). Provisional partial English transcript sits at the bottom inside `--bg-recessed` with a muted `"Listening..."` cue so completed segments stay visually stable above it. A compact `Clear` button sits inline beside the feed label once at least one segment exists.
   - **Express tab:** Visible `<label>` for the Indonesian `<textarea>`, a 3-option segmented tone selector (`Simple`, `Natural`, `Professional`), a clear primary action button (`Translate to English`), and an output card displaying the English sentence with a `Copy sentence` button and inline confirmation (`Copied`).
4. **Sticky bottom session control bar (Translate tab only):**
   - When idle: single prominent primary button `Start listening` (with one-line privacy reminder above or beneath: `Audio is not saved. Start only after meeting consent.`).
   - When active: `Pause` / `Resume` secondary button + `Stop listening` destructive-outlined button (`--error` text/border, never screaming solid red across the whole bar).
   - Reserves bottom padding on the transcript list so the latest caption is never obscured by the control bar.

---

## 5. Components & States (R-04, R-08, R-09, R-15, R-26, R-27)

### Icons (R-04)

Use simple geometric 16px-18px stroke icons (`1.75px` stroke, sharp-subtle `1.5px` joins) only where they clarify action or state:
- Play / Pause / Stop (session capture)
- Copy / Check (clipboard feedback)
- Sun / Moon (theme toggle)
- Sliders / Settings gear (settings drawer)
- Alert triangle / Refresh (error and reconnect)

**Forbidden icons:** sparkle, star, magic wand, lightning bolt, robot, glowing AI orb. None of those appear anywhere in the app. Icons never carry decorative arrows (`->` / `↗`) on standard buttons (R-08).

### Badges (R-09)

Do not add decorative capsule badges like `"AI Powered"`, `"Beta"`, `"Live AI"`, or `"Pro"`. The only compact labels allowed are functional state labels:
- `Provisional` (plain text or quiet recessed label on an unfinished partial transcript segment)
- `Listening`, `Paused`, `Reconnecting`, `Error` (in the utility bar, paired with state color)

### Buttons & Controls (R-15, R-39)

- Use native `<button type="button">` for actions, `<a href>` only for real destinations.
- Specific button labels: `Start listening`, `Pause`, `Resume`, `Stop listening`, `Translate to English`, `Copy sentence`, `Clear transcript`, `Retry connection`. Avoid generic labels (`Get Started`, `Try Now`, `Go`).
- Minimum interactive target: `44px x 44px` hit box (use padding even for visually compact icon buttons like Copy or Settings).
- Distinct states required on every button: default, `:hover`, `:active`, `:disabled` (`cursor: not-allowed`, reduced contrast with visible muted border, never clickable), and `:focus-visible`.
- Set `cursor: pointer` once in the base CSS layer for enabled interactive controls.

### Required UI States (R-27)

Every view handles all relevant states with clear cause and next action:

| View / State | What the user sees | Next action |
|---|---|---|
| **Translate: Empty (first run)** | Short plain note: `Open a Google Meet tab, then start listening. English speech appears here with Indonesian translations below.` | Click `Start listening` |
| **Translate: Starting / Connecting** | Inline status `Connecting to meeting audio...` with non-blocking indicator (button disabled to prevent double capture). | Wait or cancel via `Stop listening` |
| **Translate: Partial (live speech)** | Recessed row at bottom showing provisional English words as spoken, labeled `Transcribing...`. | Updates in place; translates once segment completes |
| **Translate: Paused** | Warning banner: `Listening paused. Audio from the meeting tab is not being transcribed.` | Click `Resume` or `Stop listening` |
| **Translate: Reconnecting** | Warning banner: `Connection lost. Reconnecting to transcription server (attempt N)...` | Automatic retry, or `Stop listening` |
| **Translate: Error** | Error banner stating exact reason (e.g., `Could not capture tab audio. Open a Google Meet tab and try again.` or `Transcription server unreachable.`). | `Retry connection` or `Start listening` |
| **Express: Empty** | Clean textarea with honest placeholder (`Tulis kalimat dalam Bahasa Indonesia...`), disabled `Translate to English` until non-empty, output panel hidden or labeled `Translation appears here`. | Type Indonesian text |
| **Express: Loading** | Button text shifts to `Translating...` with `aria-busy="true"`; input remains readable. | Wait for response |
| **Express: Success** | Translated English sentence in primary reading card (`17px`), `Copy sentence` button; clicking copies and flips label to `Copied` for 2 seconds (`aria-live="polite"`). | Read aloud or copy |
| **Express: Error** | Clear inline message below the composer naming the failure (e.g., `Translation failed. Check your connection and try again.`). Input text is preserved. | Click `Translate to English` again |

### Settings Drawer / View

Opened from the Settings icon button in the utility header; closable with `Escape` and a visible `Close` button (focus returns to trigger on close). Contains only real MVP controls:
- Languages (read-only informational row until multi-language ships: `English -> Indonesian` / `Indonesian -> English`, clearly labeled without dead dropdowns)
- Default outbound tone (`Simple`, `Natural`, `Professional`)
- Transcript font size (`Small`, `Medium`, `Large`)
- Theme (`System`, `Light`, `Dark`)
- Privacy note (`Audio and transcripts are not stored by default.`)

---

## 6. Motion & Accessibility (R-19, R-32, R-39)

### Motion Rules (`MOTION 1`)

- All non-essential transitions are wrapped inside `@media (prefers-reduced-motion: no-preference)`.
- Under `prefers-reduced-motion: reduce`, transitions drop to `0ms`.
- Permitted single-shot transitions:
  - Button hover/press color shift: `120ms ease-out`
  - Tab active indicator shift: `160ms ease-out`
  - Newly completed transcript pair fade/settle (`opacity: 0 -> 1`, `translateY(4px) -> 0`): `180ms ease-out`
  - Settings drawer open/close: `180ms ease-out`
- **Forbidden:** blinking cursor simulations, pulsing status dots, shimmering gradients, skeleton bounces, looping spinners lasting without status text.

### Keyboard & Screen Reader Rules

- Full logical `Tab` / `Shift+Tab` order matching top-to-bottom visual order.
- Native `<button>`, `<label htmlFor>`, `<textarea>`, `role="tablist"` / `role="tab"` / `role="tabpanel"` with arrow-key tab switching.
- Visible `:focus-visible` outline on every interactive element: `2px solid var(--accent)` with `2px` offset (never `outline: none` without replacement). Verified >= `5.8:1` in light and >= `7.0:1` in dark.
- Live transcription container uses `aria-live="polite"` only for completed translated segments (not every partial token) so screen readers stay usable.
- Copy confirmation and error banners announce via `aria-live="polite"` / `role="alert"`.
- Full document semantics on `sidepanel/index.html` and `popup/index.html`: `<html lang="en">`, unique `<title>`, `<header>`, `<nav>`, `<main>`, one `<h1>`, no skipped heading levels, no `user-scalable=no`.

---

## 7. Voice & Microcopy Rules (R-02, R-16, R-36, R-38)

- Write direct, practical product language. Name the actor and the real behavior (`Start listening`, `Audio is not saved`).
- No em dashes (`—`) anywhere in UI copy or documentation. Use commas, periods, colons, or parentheses.
- No buzzwords (`AI-powered`, `seamless`, `effortless`, `intelligent`, `revolutionary`, `next-generation`, `cutting-edge`, `powerful`).
- No fabricated metrics (`99.9% accuracy`, `2.1x faster`) or unverified compliance badges.
- No decorative emoji in headings, tabs, buttons, or alerts.
- Indonesian placeholder copy is natural and practical (`Tulis kalimat yang ingin kamu ucapkan dalam bahasa Inggris...`), never fake names or generic filler.

---

## 8. Decision Rationale Log (R-31)

| Decision | One-line reason |
|---|---|
| Warm stone light (`#F7F6F2`) and charcoal dark (`#121417`) | Reduces eye strain during long calls compared to stark white or pure black, matching Google Meet light/dark contexts. |
| Single accent: Deep Signal Teal (`#0E6B6B` / `#45B8B4`) | Separates extension actions clearly from Google Meet's blue/green call controls and avoids generic AI blue-purple gradients. |
| `Plus Jakarta Sans` + `IBM Plex Sans` bundled locally | Pairs readable Indonesian primary translations with a slightly distinct English source voice, with zero network/CSP delay in MV3. |
| Split-register vertical transcript pair | Lets users read Indonesian meaning immediately while keeping the original English line directly above for nuance checks inside a narrow 320px+ panel. |
| Two tabs (`Translate`, `Express`) + utility header | Matches the two real MVP workflows with zero dead navigation or template dashboard clutter. |
| Flat surfaces, `6px`/`8px` radii, no blur/glow | Keeps visual noise minimal beside live video feeds and preserves clear contrast hierarchy across themes. |
| `MOTION 1` with no pulsing status dot | Peripheral meeting tools must never distract the user from the speaker; literal state labels carry clarity instead. |
