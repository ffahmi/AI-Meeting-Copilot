import { useEffect, useRef } from "react";
import {
  FONT_SIZE_OPTIONS,
  LANGUAGE_META,
  LANGUAGE_OPTIONS,
  THEME_OPTIONS,
  TONE_LABELS,
  TONE_OPTIONS,
  type LanguageCode,
} from "@copilot/shared";
import { useMeetingStore } from "@/stores/meeting.store";
import { CloseIcon, SwapIcon } from "./Icons";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const settings = useMeetingStore((s) => s.settings);
  const backendReachable = useMeetingStore((s) => s.backendReachable);
  const backendMode = useMeetingStore((s) => s.backendMode);
  const updateTheme = useMeetingStore((s) => s.updateTheme);
  const updateFontSize = useMeetingStore((s) => s.updateFontSize);
  const updateDefaultTone = useMeetingStore((s) => s.updateDefaultTone);
  const updateLanguages = useMeetingStore((s) => s.updateLanguages);
  const swapLanguages = useMeetingStore((s) => s.swapLanguages);
  const status = useMeetingStore((s) => s.status);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="absolute inset-0"
        style={{ backgroundColor: "rgba(18, 20, 23, 0.36)" }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="drawer-enter relative z-10 flex h-full w-full max-w-[340px] flex-col overflow-y-auto border-l"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          boxShadow: "var(--shadow-overlay)",
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <h2
            id="settings-title"
            className="text-[0.9375rem] font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Settings
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="transition-ui inline-flex h-11 w-11 items-center justify-center rounded-[6px] hover:bg-[var(--bg-recessed)]"
            style={{ color: "var(--text-primary)" }}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="space-y-6 p-4">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3
                className="text-[0.8125rem] font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Live translation languages
              </h3>
              <button
                type="button"
                onClick={swapLanguages}
                aria-label="Swap source and target languages"
                className="transition-ui inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border px-2.5 text-[0.75rem] font-semibold hover:bg-[var(--bg-recessed)]"
                style={{
                  borderColor: "var(--border-control)",
                  color: "var(--text-primary)",
                }}
              >
                <SwapIcon className="h-3.5 w-3.5" />
                <span>Swap</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label
                  htmlFor="settings-source-lang"
                  className="mb-1 block text-[0.75rem] font-medium"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Speaker language (audio)
                </label>
                <select
                  id="settings-source-lang"
                  value={settings.sourceLang}
                  onChange={(e) =>
                    updateLanguages(e.target.value as LanguageCode, settings.targetLang)
                  }
                  className="transition-ui min-h-[44px] w-full rounded-[6px] border px-3 text-[0.8125rem] font-medium"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-control)",
                    color: "var(--text-primary)",
                  }}
                >
                  {LANGUAGE_OPTIONS.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_META[code].label} ({LANGUAGE_META[code].nativeLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="settings-target-lang"
                  className="mb-1 block text-[0.75rem] font-medium"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Translate captions to
                </label>
                <select
                  id="settings-target-lang"
                  value={settings.targetLang}
                  onChange={(e) =>
                    updateLanguages(settings.sourceLang, e.target.value as LanguageCode)
                  }
                  className="transition-ui min-h-[44px] w-full rounded-[6px] border px-3 text-[0.8125rem] font-medium"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-control)",
                    color: "var(--text-primary)",
                  }}
                >
                  {LANGUAGE_OPTIONS.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_META[code].label} ({LANGUAGE_META[code].nativeLabel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {status === "listening" || status === "paused" ? (
              <p
                className="text-[0.75rem] leading-[1.45]"
                style={{ color: "var(--status-warning)" }}
              >
                Stop and start listening again to apply a new speaker language to the active stream.
              </p>
            ) : null}
          </section>

          <fieldset>
            <legend
              className="mb-2 text-[0.8125rem] font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Default outbound tone
            </legend>
            <div className="grid grid-cols-3 gap-1.5">
              {TONE_OPTIONS.map((option) => {
                const active = settings.defaultTone === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateDefaultTone(option)}
                    className="transition-ui min-h-[44px] rounded-[6px] border px-2 text-[0.8125rem] font-semibold"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-canvas)",
                      borderColor: active ? "var(--accent)" : "var(--border-control)",
                      color: active ? "var(--accent-soft-ink)" : "var(--text-primary)",
                    }}
                  >
                    {TONE_LABELS[option]}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend
              className="mb-2 text-[0.8125rem] font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Transcript font size
            </legend>
            <div className="grid grid-cols-3 gap-1.5">
              {FONT_SIZE_OPTIONS.map((option) => {
                const active = settings.fontSize === option;
                const label = option.charAt(0).toUpperCase() + option.slice(1);
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateFontSize(option)}
                    className="transition-ui min-h-[44px] rounded-[6px] border px-2 text-[0.8125rem] font-semibold"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-canvas)",
                      borderColor: active ? "var(--accent)" : "var(--border-control)",
                      color: active ? "var(--accent-soft-ink)" : "var(--text-primary)",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend
              className="mb-2 text-[0.8125rem] font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Theme
            </legend>
            <div className="grid grid-cols-3 gap-1.5">
              {THEME_OPTIONS.map((option) => {
                const active = settings.theme === option;
                const label = option.charAt(0).toUpperCase() + option.slice(1);
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateTheme(option)}
                    className="transition-ui min-h-[44px] rounded-[6px] border px-2 text-[0.8125rem] font-semibold"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-canvas)",
                      borderColor: active ? "var(--accent)" : "var(--border-control)",
                      color: active ? "var(--accent-soft-ink)" : "var(--text-primary)",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <section
            className="border-t pt-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <h3
              className="text-[0.8125rem] font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Backend connection
            </h3>
            <p
              className="mt-1 font-source text-[0.75rem] leading-[1.5]"
              style={{ color: "var(--text-secondary)", overflowWrap: "anywhere" }}
            >
              {settings.apiBaseUrl}
            </p>
            <p
              className="mt-1 text-[0.75rem] font-medium"
              style={{
                color:
                  backendReachable === true
                    ? "var(--status-success)"
                    : backendReachable === false
                      ? "var(--status-error)"
                      : "var(--text-muted)",
              }}
            >
              {backendReachable === true
                ? `Connected (${
                    backendMode === "gemini"
                      ? "Gemini live"
                      : backendMode === "openai"
                        ? "OpenAI live"
                        : "Mock preview"
                  })`
                : backendReachable === false
                  ? "Unreachable. Start the local API server."
                  : "Checking backend..."}
            </p>
          </section>

          <section
            className="border-t pt-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <h3
              className="text-[0.8125rem] font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Privacy
            </h3>
            <p
              className="mt-1 text-[0.8125rem] leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              Audio and transcripts are not stored by default. Provider API keys stay on the backend server.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
