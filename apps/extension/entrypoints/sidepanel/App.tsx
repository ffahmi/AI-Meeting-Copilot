import { useEffect, useRef } from "react";
import type { AiMode } from "@copilot/shared";
import { Header } from "@/components/Header";
import { TranscriptFeed } from "@/components/TranscriptFeed";
import { ExpressComposer } from "@/components/ExpressComposer";
import { SessionControls } from "@/components/SessionControls";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { fetchHealth, getOrCreateSession } from "@/services/api.service";
import { DirectDisplayCaptureSession } from "@/services/direct-capture.service";
import type { BackgroundCommand, ExtensionEventMessage } from "@/services/messages";
import { useMeetingStore, type ActiveTab } from "@/stores/meeting.store";

function isExtensionRuntime(): boolean {
  return (
    typeof chrome !== "undefined" &&
    Boolean(chrome.runtime?.sendMessage) &&
    Boolean(chrome.tabCapture?.getMediaStreamId) &&
    Boolean(chrome.tabs?.query)
  );
}

const TABS: Array<{ id: ActiveTab; label: string }> = [
  { id: "translate", label: "Translate" },
  { id: "express", label: "Express" },
];

export function App() {
  const activeTab = useMeetingStore((s) => s.activeTab);
  const settingsOpen = useMeetingStore((s) => s.settingsOpen);
  const settings = useMeetingStore((s) => s.settings);
  const setActiveTab = useMeetingStore((s) => s.setActiveTab);
  const setStatus = useMeetingStore((s) => s.setStatus);
  const setBackendHealth = useMeetingStore((s) => s.setBackendHealth);
  const setPartial = useMeetingStore((s) => s.setPartial);
  const upsertCompletedTranscript = useMeetingStore((s) => s.upsertCompletedTranscript);
  const applyTranslation = useMeetingStore((s) => s.applyTranslation);
  const markTranslationFailed = useMeetingStore((s) => s.markTranslationFailed);
  const setSettingsOpen = useMeetingStore((s) => s.setSettingsOpen);
  const hydrateSettings = useMeetingStore((s) => s.hydrateSettings);

  const settingsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const directCaptureRef = useRef<DirectDisplayCaptureSession | null>(null);

  useEffect(() => {
    directCaptureRef.current = new DirectDisplayCaptureSession({
      onStatus: setStatus,
      onPartial: setPartial,
      onTranscriptCompleted: upsertCompletedTranscript,
      onTranslationCompleted: applyTranslation,
      onTranslationFailed: markTranslationFailed,
    });
    return () => {
      directCaptureRef.current?.stop();
      directCaptureRef.current = null;
    };
  }, [setStatus, setPartial, upsertCompletedTranscript, applyTranslation, markTranslationFailed]);

  useEffect(() => {
    void hydrateSettings();
  }, [hydrateSettings]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme);
    document.documentElement.setAttribute("data-font-size", settings.fontSize);
  }, [settings.theme, settings.fontSize]);

  useEffect(() => {
    let cancelled = false;
    fetchHealth(settings.apiBaseUrl)
      .then((health) => {
        if (!cancelled) {
          setBackendHealth(true, health.mode);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBackendHealth(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [settings.apiBaseUrl, setBackendHealth]);

  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.onMessage) {
      return;
    }

    const listener = (message: ExtensionEventMessage) => {
      if (!message || typeof message !== "object" || !("type" in message)) return;
      switch (message.type) {
        case "copilot.status":
          setStatus({
            status: message.status,
            mode: message.mode,
            startedAt: message.startedAt,
            reconnectAttempt: message.reconnectAttempt,
            errorMessage: message.errorMessage,
          });
          break;
        case "copilot.partial":
          setPartial(message.segmentId, message.text);
          break;
        case "copilot.transcriptCompleted":
          upsertCompletedTranscript(message.segmentId, message.text, message.timestamp);
          break;
        case "copilot.translationCompleted":
          applyTranslation(
            message.segmentId,
            message.original,
            message.translated,
            message.timestamp,
            message.mode,
          );
          break;
        case "copilot.translationFailed":
          markTranslationFailed(message.segmentId, message.message);
          break;
      }
    };

    chrome.runtime.onMessage.addListener(listener);

    chrome.runtime
      .sendMessage({ type: "session.getState" } satisfies BackgroundCommand)
      .then((res?: { ok?: boolean; data?: { status?: string; mode?: AiMode; startedAt?: number | null; reconnectAttempt?: number } }) => {
        if (res?.ok && res.data?.status && res.data.status !== "idle") {
          setStatus({
            status: res.data.status as "connecting" | "listening" | "paused" | "reconnecting" | "error",
            mode: res.data.mode,
            startedAt: res.data.startedAt ?? null,
            reconnectAttempt: res.data.reconnectAttempt ?? 0,
          });
        }
      })
      .catch(() => {
        // Offscreen worker not active yet.
      });

    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, [setStatus, setPartial, upsertCompletedTranscript, applyTranslation, markTranslationFailed]);

  const handleStartListening = async () => {
    if (!isExtensionRuntime()) {
      setStatus({
        status: "error",
        errorMessage:
          "Tab audio capture requires loading this panel as a Chrome extension beside Google Meet.",
      });
      return;
    }

    setStatus({ status: "connecting", errorMessage: null });

    try {
      const [activeTabInfo] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!activeTabInfo?.id) {
        throw new Error("No active browser tab found. Open Google Meet and try again.");
      }

      const tabUrl = activeTabInfo.url ?? "";
      if (
        tabUrl.startsWith("chrome://") ||
        tabUrl.startsWith("chrome-extension://") ||
        tabUrl.startsWith("edge://") ||
        tabUrl.startsWith("about:")
      ) {
        throw new Error(
          "Chrome system pages cannot be captured. Switch to a Google Meet or English video tab, then try again.",
        );
      }

      // Request the tab capture stream ID first so the click's user gesture is still active.
      const streamIdResult = await new Promise<{ streamId?: string; needsFallback?: boolean; error?: string }>(
        (resolve) => {
          chrome.tabCapture.getMediaStreamId(
            { targetTabId: activeTabInfo.id },
            (id) => {
              if (chrome.runtime.lastError || !id) {
                const rawMsg = chrome.runtime.lastError?.message ?? "";
                if (
                  rawMsg.includes("not been invoked") ||
                  rawMsg.includes("activeTab")
                ) {
                  resolve({ needsFallback: true });
                  return;
                }
                resolve({
                  error: rawMsg || "Could not capture audio from the active tab.",
                });
                return;
              }
              resolve({ streamId: id });
            },
          );
        },
      );

      if (streamIdResult.needsFallback) {
        if (!directCaptureRef.current) {
          throw new Error("Audio capture session could not be initialized.");
        }
        await directCaptureRef.current.start({
          wsUrl: settings.wsBaseUrl.trim().replace(/\/+$/, ""),
          sourceLang: settings.sourceLang,
          targetLang: settings.targetLang,
          getSession: async () => {
            const session = await getOrCreateSession(settings.apiBaseUrl);
            setBackendHealth(true, session.mode);
            return { token: session.token, mode: session.mode };
          },
        });
        return;
      }

      if (streamIdResult.error || !streamIdResult.streamId) {
        throw new Error(streamIdResult.error || "Could not capture tab audio.");
      }

      const session = await getOrCreateSession(settings.apiBaseUrl);
      setBackendHealth(true, session.mode);

      const response = (await chrome.runtime.sendMessage({
        type: "session.start",
        streamId: streamIdResult.streamId,
        tabId: activeTabInfo.id,
        wsUrl: settings.wsBaseUrl.trim().replace(/\/+$/, ""),
        apiBaseUrl: settings.apiBaseUrl.trim().replace(/\/+$/, ""),
        token: session.token,
        mode: session.mode,
        sourceLang: settings.sourceLang,
        targetLang: settings.targetLang,
      } satisfies BackgroundCommand)) as { ok?: boolean; error?: string } | undefined;

      if (!response?.ok) {
        throw new Error(response?.error || "Failed to start audio capture.");
      }
    } catch (err) {
      setStatus({
        status: "error",
        errorMessage:
          err instanceof Error
            ? err.message
            : "Could not start listening. Make sure the API server is running and a Google Meet tab is active.",
      });
    }
  };

  const handlePause = () => {
    if (directCaptureRef.current?.isActive()) {
      directCaptureRef.current.pause();
      return;
    }
    if (!isExtensionRuntime()) return;
    chrome.runtime.sendMessage({ type: "session.pause" } satisfies BackgroundCommand).catch(() => {});
  };

  const handleResume = () => {
    if (directCaptureRef.current?.isActive()) {
      directCaptureRef.current.resume();
      return;
    }
    if (!isExtensionRuntime()) return;
    chrome.runtime.sendMessage({ type: "session.resume" } satisfies BackgroundCommand).catch(() => {});
  };

  const handleStop = () => {
    if (directCaptureRef.current?.isActive()) {
      directCaptureRef.current.stop();
      return;
    }
    if (!isExtensionRuntime()) {
      setStatus({ status: "idle", startedAt: null, errorMessage: null });
      return;
    }
    chrome.runtime.sendMessage({ type: "session.stop" } satisfies BackgroundCommand).catch(() => {});
  };

  const handleTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex =
      event.key === "ArrowRight"
        ? (index + 1) % TABS.length
        : (index - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex];
    if (nextTab) {
      setActiveTab(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleOpenSettings = (trigger: HTMLButtonElement | null) => {
    settingsTriggerRef.current = trigger;
    setSettingsOpen(true);
  };

  const handleCloseSettings = () => {
    setSettingsOpen(false);
    settingsTriggerRef.current?.focus();
  };

  return (
    <div className="panel-shell">
      <Header onOpenSettings={handleOpenSettings} />

      <nav
        aria-label="Workspace modes"
        className="shrink-0 border-b panel-pad"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div role="tablist" aria-label="Translation modes" className="reading-measure flex gap-2">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`tabpanel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className="transition-ui relative min-h-[44px] flex-1 border-b-2 px-2 text-[0.875rem] leading-[1.2] hover:bg-[var(--bg-recessed)]"
                style={{
                  borderBottomColor: selected ? "var(--accent)" : "transparent",
                  color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                  fontWeight: selected ? 600 : 500,
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main className="flex flex-1 flex-col min-h-0 overflow-hidden">
        {activeTab === "translate" ? (
          <div
            id="tabpanel-translate"
            role="tabpanel"
            aria-labelledby="tab-translate"
            className="flex flex-1 flex-col min-h-0"
          >
            <TranscriptFeed onRetry={handleStartListening} />
            <SessionControls
              onStart={handleStartListening}
              onPause={handlePause}
              onResume={handleResume}
              onStop={handleStop}
            />
          </div>
        ) : (
          <div
            id="tabpanel-express"
            role="tabpanel"
            aria-labelledby="tab-express"
            className="flex flex-1 flex-col min-h-0"
          >
            <ExpressComposer />
          </div>
        )}
      </main>

      <SettingsDrawer open={settingsOpen} onClose={handleCloseSettings} />
    </div>
  );
}
