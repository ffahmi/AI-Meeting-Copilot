# AI Meeting Copilot --- Product Specification & Technical Blueprint

**Version:** MVP 1.0\
**Platform:** Chrome Extension\
**Target users:** Remote workers\
**Meeting platform for initial release:** Google Meet\
**Languages:** English ↔ Indonesian\
**Output:** Text only

## 1. Product Overview

### Product vision

AI Meeting Copilot is a Chrome Extension that helps Indonesian remote
workers understand and express themselves during meetings with native
English speakers.

The MVP has two main workflows:

1.  **Understand (Inbound):** Transcribe spoken English and translate it
    into Indonesian in near real time.
2.  **Express (Outbound):** Let users write in Indonesian and receive a
    natural English version they can read aloud.

The product assists communication; it does not speak on the user's
behalf.

### Problem statement

Remote workers may struggle to follow fast conversations, understand
different English accents, recognize unfamiliar professional
terminology, or respond confidently in English.

### Product goals

  -----------------------------------------------------------------------
  Goal                                MVP target
  ----------------------------------- -----------------------------------
  Live transcription                  Display English speech
                                      progressively

  Inbound translation                 Translate completed English
                                      segments into Indonesian

  Outbound translation                Convert Indonesian text into
                                      natural English

  Latency                             Aim for 2--4 seconds after a spoken
                                      sentence is complete

  Readability                         Show original and translated text
                                      clearly

  Reliability                         Handle network interruptions and
                                      reconnect safely

  Privacy                             Do not store audio by default
  -----------------------------------------------------------------------

Latency figures are engineering targets, not guaranteed performance.
Validate them with real-world testing.

## 2. Target Users and Use Cases

  Persona           Primary need
  ----------------- ----------------------------------------------------
  Remote worker     Follow discussions with an international team
  UI/UX designer    Understand client feedback and design reviews
  Developer         Follow technical discussions
  Freelancer        Communicate with international clients
  Project manager   Understand instructions, priorities, and deadlines

**Example:** An Indonesian developer joins a meeting with a New Zealand
company. The extension transcribes the client's English and displays an
Indonesian translation. When the developer wants to respond, they type
in Indonesian and receive a natural English sentence to say aloud.

## 3. MVP Scope

### Included

-   Chrome Extension using Manifest V3
-   Initial support for Google Meet in Chrome
-   English-to-Indonesian live transcription and translation
-   Indonesian-to-English text translation
-   Original transcript and translated text
-   Express text composer
-   Copy translated text
-   Basic translation tone settings
-   Start, stop, pause, and resume controls
-   Basic error handling and reconnection

### Excluded from MVP

-   AI voice dubbing or generated speech
-   Automatic Indonesian speech capture
-   AI-generated replies based on meeting context
-   Meeting summaries
-   Speaker identification
-   Zoom and Microsoft Teams support
-   Desktop application
-   Team workspaces and administration
-   Cloud transcript history
-   Audio recording and playback

## 4. Core Features

### 4.1 Live Inbound Translation

-   Capture audio from the active meeting tab after the user explicitly
    starts it.
-   Stream audio to the backend.
-   Transcribe spoken English progressively.
-   Translate completed transcript segments into Indonesian.
-   Display the original English and Indonesian translation together.
-   Include timestamps where available.
-   Keep the latest conversation visible and allow scrolling.

### 4.2 Outbound Translation --- Express

-   Provide a text input for Indonesian.
-   Translate the text into natural English.
-   Preserve the user's original meaning.
-   Avoid adding unsupported information.
-   Allow the user to copy the result.
-   Support tone preferences:
    -   Simple
    -   Natural
    -   Professional

### 4.3 Meeting Assistant Panel

-   Open from the Chrome Extension.
-   Use two main tabs: **Translate** and **Express**.
-   Show listening status.
-   Start and stop audio capture.
-   Pause and resume processing.
-   Clear the visible transcript.
-   Minimize or reopen the panel.

### 4.4 Settings

-   Source language: English
-   Target language: Indonesian
-   Outbound tone: Simple, Natural, or Professional
-   Transcript font size: Small, Medium, or Large

## 5. User Stories and Acceptance Criteria

  -----------------------------------------------------------------------
  ID                      User story              Acceptance criteria
  ----------------------- ----------------------- -----------------------
  US-01                   Start meeting audio     User can start capture
                          capture                 through an explicit
                                                  extension interaction

  US-02                   Understand spoken       Transcript appears
                          English                 progressively

  US-03                   Read Indonesian         Completed segments show
                          translation             an Indonesian
                                                  translation

  US-04                   Translate a response    Indonesian input
                                                  produces natural
                                                  English

  US-05                   Copy a response         Copy action places
                                                  translated text on the
                                                  clipboard

  US-06                   Change tone             Selected tone affects
                                                  outbound translation

  US-07                   Stop capture            Audio processing stops
                                                  when the user stops the
                                                  session

  US-08                   Recover from network    The UI reports the
                          loss                    interruption and
                                                  attempts a safe
                                                  reconnect
  -----------------------------------------------------------------------

## 6. User Experience and Main Workflow

### Inbound workflow

1.  User opens Google Meet in Chrome.
2.  User opens AI Meeting Copilot.
3.  User explicitly selects the meeting tab and starts listening.
4.  Extension captures tab audio with Chrome's supported capture API.
5.  Audio is processed in an Offscreen Document.
6.  Audio is streamed to the backend.
7.  Backend sends audio to the transcription service.
8.  Partial English transcript is displayed.
9.  Completed transcript segments are sent to the translation service.
10. Indonesian translations appear beside the original English.

### Outbound workflow

1.  User opens the Express tab.
2.  User enters a sentence in Indonesian.
3.  User selects a tone.
4.  Extension sends the text and tone to the backend.
5.  Backend requests an English translation from the AI service.
6.  The result is returned to the extension.
7.  User reviews, copies, and says the sentence themselves.

### Suggested UI layout

**Translate tab** - Listening indicator - English original transcript -
Indonesian translation - Timestamp - Copy action - Pause / Stop controls

**Express tab** - Indonesian text area - Tone selector - Translate
button - English result - Copy button

## 7. Technical Architecture

### Recommended architecture

``` text
Google Meet (Chrome tab)
        |
        v
Chrome Extension — Manifest V3
  |-- Side Panel (React UI)
  |-- Background Service Worker
  |-- Offscreen Document
  |-- AudioWorklet processor
  |-- Express text composer
        |
        | WebSocket audio stream / HTTPS text request
        v
Node.js Backend (Fastify)
  |-- Authentication and authorization
  |-- WebSocket transcription gateway
  |-- Audio validation and processing
  |-- Translation service
  |-- Rate limiting and usage controls
        |
        v
OpenAI API
  |-- Realtime transcription
  |-- Text translation
        |
        v
Chrome Extension UI
  |-- English transcript
  |-- Indonesian translation
  |-- English response text
```

### 7.1 Inbound technical workflow

1.  User clicks Start Listening.
2.  Extension requests capture of the selected tab using
    `chrome.tabCapture`.
3.  An Offscreen Document manages audio processing.
4.  `AudioContext` and `AudioWorklet` process the captured audio.
5.  Audio is converted to the format required by the transcription
    service, such as PCM16 where appropriate.
6.  Audio chunks are streamed to the backend over WebSocket.
7.  Backend forwards audio to the transcription API.
8.  Partial transcript events are returned for progressive display.
9.  Completed transcript segments are passed to the translation service.
10. Translation results are sent to the extension.

**Important Chrome behavior:** tab capture must be initiated through an
appropriate user gesture. Capturing tab audio can stop its normal
playback unless the captured stream is connected back to the audio
output. Implement and test audio passthrough so users can continue
hearing the meeting.

### 7.2 Outbound technical workflow

1.  User submits Indonesian text and a tone preference.
2.  Extension sends the request to the backend over HTTPS.
3.  Backend validates the request and applies rate limits.
4.  Backend sends a translation prompt to the OpenAI text API.
5.  Backend returns the translated English text.
6.  Extension displays the result and enables copying.

### 7.3 Suggested translation system prompt

``` text
You are an English communication assistant
for Indonesian remote workers.

Translate the user's Indonesian text into
natural, grammatically correct English.

Requirements:
- Preserve the original meaning.
- Use natural spoken English.
- Avoid unnecessarily complex vocabulary.
- Adapt the tone based on user preference.
- Do not add information.
- Return only the translated sentence.
```

## 8. API Design

### HTTP endpoints

  ------------------------------------------------------------------------
  Method                  Endpoint                 Purpose
  ----------------------- ------------------------ -----------------------
  POST                    `/api/v1/auth/session`   Create or validate an
                                                   application session

  POST                    `/api/v1/translate`      Translate outbound text

  GET                     `/api/v1/health`         Health check

  WS                      `/ws/transcribe`         Stream audio and
                                                   receive transcript
                                                   events
  ------------------------------------------------------------------------

### Example WebSocket event contract

``` typescript
// Client -> Server
type ClientEvent =
  | {
      type: "audio.chunk";
      audio: string;
      sequence: number;
    }
  | {
      type: "audio.stop";
    };

// Server -> Client
type ServerEvent =
  | {
      type: "transcript.partial";
      text: string;
    }
  | {
      type: "transcript.completed";
      text: string;
      segmentId?: string;
    }
  | {
      type: "translation.completed";
      original: string;
      translated: string;
      segmentId?: string;
    }
  | {
      type: "error";
      code?: string;
      message: string;
    };
```

Treat this as an initial contract. Define payload size limits, sequence
handling, authentication, session IDs, and error codes before
implementation.

### Transcript handling

-   Display partial transcript as provisional text.
-   Translate completed segments rather than every partial token.
-   Avoid duplicate translations when transcript updates arrive.
-   Preserve segment order.
-   Include timestamps when available.
-   Do not assume every transcription provider uses the same event names
    or audio format; adapt them in a provider-specific service.

## 9. Recommended Technology Stack

  Layer                 Technology
  --------------------- --------------------------------------------
  Extension framework   WXT
  Extension UI          React
  Language              TypeScript
  Styling               Tailwind CSS
  State management      Zustand
  Validation            Zod
  Backend               Node.js + Fastify
  Realtime transport    WebSocket
  AI transcription      OpenAI realtime transcription model
  Text translation      OpenAI text model via backend
  Package manager       pnpm
  Database              PostgreSQL, optional for MVP
  Authentication        Supabase Auth, if accounts are needed
  Landing page          Next.js, optional
  Backend hosting       Railway or another persistent Node.js host

A persistent backend host is preferable for long-lived WebSocket
sessions. A serverless deployment should only be used after confirming
that its runtime and connection limits support the required streaming
behavior.

## 10. Repository Structure

Recommended monorepo: `ai-meeting-copilot`

``` text
ai-meeting-copilot/
|
|-- apps/
|   |-- extension/
|   |   |-- entrypoints/
|   |   |   |-- background.ts
|   |   |   |-- sidepanel/
|   |   |   |   |-- index.html
|   |   |   |   |-- App.tsx
|   |   |   |-- popup/
|   |   |   |   |-- App.tsx
|   |   |   |-- offscreen/
|   |   |       |-- index.html
|   |   |       |-- audio-processor.ts
|   |   |-- components/
|   |   |   |-- MeetingStatus.tsx
|   |   |   |-- TranscriptList.tsx
|   |   |   |-- TranslationCard.tsx
|   |   |   |-- ExpressComposer.tsx
|   |   |   |-- SettingsPanel.tsx
|   |   |-- hooks/
|   |   |   |-- useAudioCapture.ts
|   |   |   |-- useWebSocket.ts
|   |   |   |-- useTranslation.ts
|   |   |-- services/
|   |   |   |-- audio.service.ts
|   |   |   |-- socket.service.ts
|   |   |   |-- translation.service.ts
|   |   |-- stores/
|   |   |   |-- meeting.store.ts
|   |   |-- manifest.json
|   |
|   |-- api/
|       |-- src/
|           |-- modules/
|           |   |-- auth/
|           |   |-- transcription/
|           |   |-- translation/
|           |   |-- health/
|           |-- websocket/
|           |   |-- transcription.gateway.ts
|           |-- services/
|           |   |-- openai.service.ts
|           |   |-- audio.service.ts
|           |-- middleware/
|           |-- config/
|           |-- server.ts
|
|-- packages/
|   |-- shared/
|   |   |-- types/
|   |   |-- schemas/
|   |   |-- constants/
|   |-- ui/
|       |-- components/
|       |-- styles/
|
|-- docs/
|   |-- product-spec.md
|   |-- architecture.md
|   |-- api-contract.md
|
|-- .env.example
|-- package.json
|-- pnpm-workspace.yaml
|-- tsconfig.base.json
|-- README.md
```

## 11. Chrome Extension Manifest

Illustrative Manifest V3 configuration:

``` json
{
  "manifest_version": 3,
  "name": "AI Meeting Copilot",
  "version": "0.1.0",
  "description": "Real-time English Indonesian meeting assistant",
  "permissions": [
    "tabCapture",
    "offscreen",
    "storage",
    "sidePanel"
  ],
  "host_permissions": [
    "https://api.yourdomain.com/*"
  ],
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "side_panel": {
    "default_path": "sidepanel.html"
  },
  "action": {
    "default_title": "Open AI Meeting Copilot"
  }
}
```

This is a starting point, not a production-ready manifest. WXT may
generate parts of the manifest through its configuration. Keep
permissions minimal and verify the generated extension package.

## 12. Development Roadmap

Estimated schedule: 5 weeks for one developer familiar with TypeScript,
React, APIs, and browser extensions. This is a planning estimate, not a
delivery guarantee.

### Week 1 --- Project Foundation

-   Create GitHub repository.
-   Configure pnpm monorepo.
-   Set up WXT, React, and TypeScript.
-   Set up Fastify backend.
-   Configure Manifest V3.
-   Build the initial side panel.

**Deliverable:** Installable extension skeleton.

### Week 2 --- Audio Capture and Transcription

-   Implement `chrome.tabCapture`.
-   Implement Offscreen Document.
-   Build AudioWorklet processor.
-   Convert audio to the required format.
-   Establish WebSocket connection.
-   Integrate realtime transcription.
-   Verify audio passthrough.

**Deliverable:** Live English transcript from a meeting tab.

### Week 3 --- Translation Engine

-   Implement translation service.
-   Connect completed transcript segments to translation.
-   Display original and translated text.
-   Handle partial and completed transcript events.
-   Add errors and reconnection handling.

**Deliverable:** Working English-to-Indonesian translation.

### Week 4 --- Outbound Translation

-   Build Express composer.
-   Integrate Indonesian-to-English translation.
-   Add tone selection.
-   Add copy functionality.
-   Implement basic settings.
-   Polish the interface.

**Deliverable:** Working two-way text translation.

### Week 5 --- Testing and Beta Release

-   Test with Google Meet.
-   Test different English accents.
-   Test long-running sessions.
-   Measure latency and API usage.
-   Test network failure and recovery.
-   Review permissions and privacy.
-   Package the extension for beta distribution.

**Deliverable:** MVP beta.

## 13. Development Priorities

Build in this order:

1.  **Audio capture:** prove the extension can capture meeting-tab audio
    while preserving playback.
2.  **Transcription:** prove that audio can be streamed and converted
    into text.
3.  **Inbound translation:** translate completed English segments into
    Indonesian.
4.  **Outbound translation:** translate Indonesian text into English.
5.  **Polish:** improve UI, reliability, privacy, and performance.

Do not build the full translation interface before proving the
audio-capture pipeline.

## 14. Privacy and Security Requirements

Meeting audio and transcripts may contain confidential or personal
information. Privacy must be designed into the product.

-   Process audio only after the user explicitly starts a session.
-   Clearly show when audio is being processed.
-   Inform meeting participants and obtain any consent required by
    applicable law and workplace policy.
-   Do not store audio by default.
-   Do not store transcripts by default.
-   Keep provider API keys on the backend, never in extension code.
-   Use HTTPS and WSS.
-   Authenticate WebSocket sessions.
-   Apply request limits and usage controls.
-   Stop processing when the user stops the session or the meeting tab
    closes.
-   Provide deletion controls if persistent storage is introduced.
-   Review the privacy policies and data-processing terms of all service
    providers.

## 15. Testing Plan and Acceptance Criteria

  -----------------------------------------------------------------------
  Test                                Expected result
  ----------------------------------- -----------------------------------
  Google Meet audio capture           Audio is captured from the selected
                                      tab

  Audio passthrough                   User can still hear the meeting

  English transcription               Text appears progressively

  Indonesian translation              Completed segments are translated
                                      accurately

  Accent testing                      Test American, British, Australian,
                                      and New Zealand English

  Express mode                        Indonesian input produces natural
                                      English

  Tone selector                       Selected tone affects the output

  Copy action                         Translated text can be copied

  Stop capture                        Audio processing stops promptly

  Network interruption                User sees a clear error and safe
                                      recovery behavior

  Long meeting                        No significant memory leak or
                                      uncontrolled resource growth

  API security                        Provider API key is not exposed in
                                      extension files
  -----------------------------------------------------------------------

### Performance targets

-   Inbound translation: aim for 2--4 seconds after a spoken sentence is
    complete.
-   Outbound translation: aim for under 3 seconds for short text.
-   No provider API key in the client.
-   No default audio storage.
-   No loss of meeting playback during capture.

These targets must be validated under realistic network and meeting
conditions.

## 16. Cost Planning

Primary operational costs:

-   Audio transcription, usually metered by audio duration.
-   Text translation, usually metered by token usage.
-   Persistent backend hosting for WebSocket sessions.
-   Domain and distribution costs.
-   Monitoring and error reporting.

Illustrative transcription calculation using an assumed rate of
US\$0.017 per audio minute:

``` text
100 users × 10 hours per month × 60 minutes
= 60,000 audio minutes

60,000 × US$0.017
= US$1,020 per month
```

This is a transcription-only illustration, not a complete operating-cost
estimate. Verify current provider pricing before budgeting. Translation,
hosting, taxes, and other services are additional.

Implement usage limits, per-user metering, and cost monitoring before a
public launch.

## 17. MVP Definition of Done

-   [ ] Repository and development environment are ready.
-   [ ] Chrome Extension installs locally.
-   [ ] Google Meet tab audio can be captured.
-   [ ] Meeting playback remains audible.
-   [ ] Live English transcription works.
-   [ ] English-to-Indonesian translation works.
-   [ ] Indonesian-to-English translation works.
-   [ ] Tone selector works.
-   [ ] Copy translation works.
-   [ ] Stop and reconnect behavior works.
-   [ ] API keys are protected on the backend.
-   [ ] Privacy and consent flow is available.
-   [ ] Beta testing is complete.

## 18. First Technical Milestone: Proof of Concept

Before implementing the complete MVP, build a small technical proof of
concept.

1.  Create the `ai-meeting-copilot` repository.
2.  Set up WXT, React, and TypeScript.
3.  Create an extension that opens a Side Panel.
4.  Implement Google Meet tab audio capture.
5.  Verify that meeting audio remains audible.
6.  Stream captured audio to a backend.
7.  Display live English transcription in the extension.

**Success criterion:** A user opens Google Meet, clicks Start Listening,
and sees the native speaker's English words appear as text in the
extension while continuing to hear the meeting.

Once this milestone works, proceed with the translation engine and
Express mode.

## 19. Key Documentation

-   WXT: https://wxt.dev/
-   Chrome Extensions: https://developer.chrome.com/docs/extensions/
-   Chrome `tabCapture`:
    https://developer.chrome.com/docs/extensions/reference/api/tabCapture
-   Chrome Offscreen API:
    https://developer.chrome.com/docs/extensions/reference/api/offscreen
-   OpenAI Realtime API:
    https://platform.openai.com/docs/guides/realtime
-   OpenAI Audio and Transcription:
    https://platform.openai.com/docs/guides/speech-to-text
-   Fastify: https://fastify.dev/
-   Supabase: https://supabase.com/docs
