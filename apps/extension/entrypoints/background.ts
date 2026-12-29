import type { BackgroundCommand, OffscreenCommand } from "@/services/messages";

const OFFSCREEN_DOCUMENT_PATH = "offscreen.html";
let creatingOffscreen: Promise<void> | null = null;
let activeTabId: number | null = null;

async function ensureOffscreenDocument(): Promise<void> {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH)],
  });

  if (existingContexts.length > 0) {
    return;
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen.createDocument({
    url: OFFSCREEN_DOCUMENT_PATH,
    reasons: [
      chrome.offscreen.Reason.USER_MEDIA,
      chrome.offscreen.Reason.AUDIO_PLAYBACK,
    ],
    justification:
      "Capture Google Meet tab audio, preserve speaker playback, and stream PCM16 audio for live transcription.",
  });

  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function sendToOffscreen(command: OffscreenCommand): Promise<unknown> {
  await ensureOffscreenDocument();
  return chrome.runtime.sendMessage(command);
}

export default defineBackground(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {
        // Older Chrome builds fall back to action popup.
      });
  }

  chrome.tabs.onRemoved.addListener((tabId) => {
    if (activeTabId !== null && tabId === activeTabId) {
      activeTabId = null;
      chrome.runtime.sendMessage({ type: "offscreen.stop" } satisfies OffscreenCommand).catch(() => {
        // Offscreen document may already be closed.
      });
    }
  });

  chrome.runtime.onMessage.addListener((message: BackgroundCommand, _sender, sendResponse) => {
    if (!message || typeof message !== "object" || !("type" in message)) {
      return false;
    }

    if (message.type === "session.start") {
      activeTabId = message.tabId;
      sendToOffscreen({
        type: "offscreen.start",
        streamId: message.streamId,
        tabId: message.tabId,
        wsUrl: message.wsUrl,
        apiBaseUrl: message.apiBaseUrl,
        token: message.token,
        mode: message.mode,
        sourceLang: message.sourceLang,
        targetLang: message.targetLang,
      })
        .then((res) => sendResponse({ ok: true, data: res }))
        .catch((err) => {
          activeTabId = null;
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : "Failed to start audio capture.",
          });
        });
      return true;
    }

    if (message.type === "session.pause") {
      sendToOffscreen({ type: "offscreen.pause" })
        .then(() => sendResponse({ ok: true }))
        .catch((err) =>
          sendResponse({ ok: false, error: err instanceof Error ? err.message : "Pause failed." }),
        );
      return true;
    }

    if (message.type === "session.resume") {
      sendToOffscreen({ type: "offscreen.resume" })
        .then(() => sendResponse({ ok: true }))
        .catch((err) =>
          sendResponse({ ok: false, error: err instanceof Error ? err.message : "Resume failed." }),
        );
      return true;
    }

    if (message.type === "session.stop") {
      activeTabId = null;
      chrome.runtime
        .sendMessage({ type: "offscreen.stop" } satisfies OffscreenCommand)
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: true }));
      return true;
    }

    if (message.type === "session.getState") {
      chrome.runtime
        .sendMessage({ type: "offscreen.getState" } satisfies OffscreenCommand)
        .then((res) => sendResponse({ ok: true, data: res }))
        .catch(() =>
          sendResponse({
            ok: true,
            data: { status: "idle", tabId: null, startedAt: null },
          }),
        );
      return true;
    }

    return false;
  });
});
