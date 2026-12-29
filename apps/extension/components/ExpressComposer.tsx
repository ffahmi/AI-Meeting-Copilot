import { useEffect, useState } from "react";
import {
  LANGUAGE_META,
  LANGUAGE_OPTIONS,
  MAX_OUTBOUND_TEXT_LENGTH,
  TONE_LABELS,
  TONE_OPTIONS,
  type AiMode,
  type LanguageCode,
  type TranslationTone,
} from "@copilot/shared";
import { translateOutboundText } from "@/services/api.service";
import { useMeetingStore } from "@/stores/meeting.store";
import { AlertIcon, CheckIcon, CopyIcon, SwapIcon } from "./Icons";

export function ExpressComposer() {
  const defaultTone = useMeetingStore((s) => s.settings.defaultTone);
  const apiBaseUrl = useMeetingStore((s) => s.settings.apiBaseUrl);
  const meetingSourceLang = useMeetingStore((s) => s.settings.sourceLang);
  const meetingTargetLang = useMeetingStore((s) => s.settings.targetLang);

  // Express defaults to the reverse of the live caption pair (reply in the speaker's language).
  const [sourceLang, setSourceLang] = useState<LanguageCode>(meetingTargetLang);
  const [targetLang, setTargetLang] = useState<LanguageCode>(meetingSourceLang);
  const [inputText, setInputText] = useState("");
  const [tone, setTone] = useState<TranslationTone>(defaultTone);
  const [resultText, setResultText] = useState("");
  const [resultLang, setResultLang] = useState<LanguageCode>(meetingSourceLang);
  const [resultMode, setResultMode] = useState<AiMode | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTone(defaultTone);
  }, [defaultTone]);

  const sourceMeta = LANGUAGE_META[sourceLang];
  const targetMeta = LANGUAGE_META[targetLang];
  const resultMeta = LANGUAGE_META[resultLang];
  const canSubmit = inputText.trim().length > 0 && !loading;

  const handleSwap = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setError(null);
  };

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setCopied(false);

    try {
      const response = await translateOutboundText(
        apiBaseUrl,
        trimmed,
        tone,
        sourceLang,
        targetLang,
      );
      setResultText(response.translated);
      setResultLang(targetLang);
      setResultMode(response.mode);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Translation failed. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!resultText) return;
    try {
      await navigator.clipboard.writeText(resultText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard. Select the translated text manually.");
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto panel-pad py-4">
      <div className="express-layout">
        <form onSubmit={handleTranslate} className="space-y-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
            <div>
              <label
                htmlFor="express-source-lang"
                className="mb-1 block text-[0.75rem] font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                From
              </label>
              <select
                id="express-source-lang"
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value as LanguageCode)}
                className="transition-ui min-h-[44px] w-full rounded-[6px] border px-2 text-[0.8125rem] font-semibold"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-control)",
                  color: "var(--text-primary)",
                }}
              >
                {LANGUAGE_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_META[code].label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap Express languages"
              className="transition-ui inline-flex h-[44px] w-[44px] items-center justify-center rounded-[6px] border hover:bg-[var(--bg-recessed)]"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-control)",
                color: "var(--text-primary)",
              }}
            >
              <SwapIcon />
            </button>

            <div>
              <label
                htmlFor="express-target-lang"
                className="mb-1 block text-[0.75rem] font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                To
              </label>
              <select
                id="express-target-lang"
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value as LanguageCode)}
                className="transition-ui min-h-[44px] w-full rounded-[6px] border px-2 text-[0.8125rem] font-semibold"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-control)",
                  color: "var(--text-primary)",
                }}
              >
                {LANGUAGE_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_META[code].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label
                htmlFor="express-input"
                className="text-[0.875rem] font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {sourceMeta.label} sentence
              </label>
              <span
                className="font-source tabular-nums text-[0.75rem]"
                style={{ color: "var(--text-muted)" }}
              >
                {inputText.length}/{MAX_OUTBOUND_TEXT_LENGTH}
              </span>
            </div>
            <textarea
              id="express-input"
              dir={sourceMeta.dir}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              maxLength={MAX_OUTBOUND_TEXT_LENGTH}
              rows={5}
              placeholder={
                sourceLang === "id"
                  ? `Tulis kalimat yang ingin kamu ucapkan dalam bahasa ${targetMeta.label}...`
                  : `Type what you want to say in ${targetMeta.label}...`
              }
              className={`transition-ui w-full resize-y rounded-[6px] border px-3 py-2.5 text-[0.9375rem] leading-[1.5] ${sourceMeta.dir === "rtl" ? "text-right" : ""}`}
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-control)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <fieldset>
            <legend
              className="mb-1.5 text-[0.8125rem] font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Tone
            </legend>
            <div
              className="grid grid-cols-3 gap-1 rounded-[8px] border p-1"
              style={{
                backgroundColor: "var(--bg-recessed)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {TONE_OPTIONS.map((option) => {
                const active = tone === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTone(option)}
                    className="transition-ui min-h-[44px] rounded-[6px] px-2 text-[0.8125rem] font-semibold"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "transparent",
                      color: active ? "var(--accent-soft-ink)" : "var(--text-secondary)",
                    }}
                  >
                    {TONE_LABELS[option]}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={!canSubmit}
            aria-busy={loading}
            className="transition-ui inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] px-4 text-[0.875rem] font-semibold disabled:opacity-55"
            style={{
              backgroundColor: canSubmit ? "var(--accent)" : "var(--bg-recessed)",
              color: canSubmit ? "var(--accent-ink)" : "var(--text-muted-on-recessed)",
              border: canSubmit ? "1px solid transparent" : "1px solid var(--border-control)",
            }}
          >
            {loading ? "Translating..." : `Translate to ${targetMeta.label}`}
          </button>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[6px] border px-3 py-2.5 text-[0.8125rem] leading-[1.45]"
              style={{
                backgroundColor: "var(--status-error-bg)",
                borderColor: "var(--status-error)",
                color: "var(--status-error)",
              }}
            >
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </form>

        <section
          aria-label="Translation result"
          className="rounded-[8px] border p-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: resultText ? "var(--border-control)" : "var(--border-subtle)",
          }}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2
              className="text-[0.8125rem] font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              {resultText ? `${resultMeta.label} to say aloud` : `${targetMeta.label} to say aloud`}
            </h2>
            {resultMode === "mock" ? (
              <span
                className="text-[0.75rem] font-medium"
                style={{ color: "var(--status-warning)" }}
              >
                Mock preview
              </span>
            ) : null}
          </div>

          {resultText ? (
            <>
              <p
                dir={resultMeta.dir}
                className={`text-[1.0625rem] font-medium leading-[1.55] ${resultMeta.dir === "rtl" ? "text-right" : ""}`}
                style={{ color: "var(--text-primary)", overflowWrap: "anywhere" }}
                aria-live="polite"
              >
                {resultText}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="transition-ui inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border px-3.5 text-[0.875rem] font-semibold hover:bg-[var(--bg-recessed)]"
                  style={{
                    borderColor: copied ? "var(--status-success)" : "var(--border-control)",
                    color: copied ? "var(--status-success)" : "var(--text-primary)",
                    backgroundColor: copied ? "var(--status-success-bg)" : "transparent",
                  }}
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                  <span>{copied ? "Copied" : "Copy sentence"}</span>
                </button>
                <span className="sr-only" aria-live="polite">
                  {copied ? "Translated sentence copied to clipboard." : ""}
                </span>
              </div>
            </>
          ) : (
            <p
              className="text-[0.875rem] leading-[1.5]"
              style={{ color: "var(--text-muted)" }}
            >
              Translation appears here. Review the phrasing, copy it, and read it aloud during your call.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
