import { useEffect, useRef, useState } from "react";
import {
  LANGUAGE_META,
  type LanguageCode,
  type TranscriptSegment,
} from "@copilot/shared";
import { useMeetingStore } from "@/stores/meeting.store";
import { AlertIcon, CheckIcon, CopyIcon, RefreshIcon, SwapIcon } from "./Icons";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

interface TranscriptRowProps {
  segment: TranscriptSegment;
}

function TranscriptRow({ segment }: TranscriptRowProps) {
  const [copied, setCopied] = useState(false);
  const srcDir = segment.sourceLang ? LANGUAGE_META[segment.sourceLang].dir : "ltr";
  const tgtDir = segment.targetLang ? LANGUAGE_META[segment.targetLang].dir : "ltr";
  const targetLabel = segment.targetLang
    ? LANGUAGE_META[segment.targetLang].label
    : "Indonesian";

  const handleCopy = async () => {
    const content = segment.translated
      ? `${segment.original}\n${segment.translated}`
      : segment.original;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts.
    }
  };

  return (
    <article
      className="segment-enter border-b py-3.5"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <p
          dir={srcDir}
          className={`transcript-en min-w-0 flex-1 ${srcDir === "rtl" ? "text-right" : ""}`}
        >
          {segment.original}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <time
            dateTime={segment.timestamp}
            className="font-source tabular-nums text-[0.75rem] font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            {formatTimestamp(segment.timestamp)}
          </time>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? "Segment copied" : "Copy transcript segment"}
            className="transition-ui inline-flex h-11 w-11 -my-2 -mr-2 items-center justify-center rounded-[6px] hover:bg-[var(--bg-recessed)]"
            style={{
              color: copied ? "var(--status-success)" : "var(--text-secondary)",
            }}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>
        </div>
      </div>

      {segment.translated ? (
        <p
          dir={tgtDir}
          className={`transcript-id ${tgtDir === "rtl" ? "text-right" : ""}`}
        >
          {segment.translated}
        </p>
      ) : segment.isTranslating ? (
        <p
          className="text-[0.8125rem] font-medium"
          style={{ color: "var(--text-muted)" }}
        >
          Translating to {targetLabel}...
        </p>
      ) : (
        <p
          className="text-[0.8125rem]"
          style={{ color: "var(--status-error)" }}
        >
          {segment.translationError || "Translation unavailable for this segment."}
        </p>
      )}
    </article>
  );
}

interface TranscriptFeedProps {
  onRetry: () => void;
}

export function TranscriptFeed({ onRetry }: TranscriptFeedProps) {
  const segments = useMeetingStore((s) => s.segments);
  const partialText = useMeetingStore((s) => s.partialText);
  const status = useMeetingStore((s) => s.status);
  const backendMode = useMeetingStore((s) => s.backendMode);
  const reconnectAttempt = useMeetingStore((s) => s.reconnectAttempt);
  const errorMessage = useMeetingStore((s) => s.errorMessage);
  const sourceLang = useMeetingStore((s) => s.settings.sourceLang);
  const targetLang = useMeetingStore((s) => s.settings.targetLang);
  const updateLanguages = useMeetingStore((s) => s.updateLanguages);
  const swapLanguages = useMeetingStore((s) => s.swapLanguages);
  const clearTranscript = useMeetingStore((s) => s.clearTranscript);

  const sourceMeta = LANGUAGE_META[sourceLang];
  const targetMeta = LANGUAGE_META[targetLang];
  const langCodes = Object.keys(LANGUAGE_META) as LanguageCode[];

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAutoScroll(distanceFromBottom < 80);
  };

  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "auto" });
    }
  }, [segments.length, partialText, autoScroll]);

  const scrollToLatest = () => {
    setAutoScroll(true);
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const hasContent = segments.length > 0 || partialText.length > 0;

  const showMockBanner =
    backendMode === "mock" &&
    (status === "connecting" ||
      status === "listening" ||
      status === "paused" ||
      status === "reconnecting" ||
      segments.length > 0);

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="relative flex-1 min-h-0 overflow-y-auto panel-pad pb-4 pt-3"
    >
      <div className="reading-measure">
        <div
          className="mb-3 flex items-center gap-1.5 rounded-[8px] border p-1.5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <select
            aria-label="Speaker language"
            value={sourceLang}
            onChange={(e) =>
              updateLanguages(e.target.value as LanguageCode, targetLang)
            }
            className="transition-ui min-h-[44px] min-w-0 flex-1 rounded-[6px] border px-2 text-[0.75rem] font-semibold"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-control)",
              color: "var(--text-primary)",
            }}
          >
            {langCodes.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_META[code].label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={swapLanguages}
            aria-label="Swap speaker and translation languages"
            className="transition-ui inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[6px] hover:bg-[var(--bg-recessed)]"
            style={{ color: "var(--text-secondary)" }}
          >
            <SwapIcon className="h-3.5 w-3.5" />
          </button>

          <select
            aria-label="Translation language"
            value={targetLang}
            onChange={(e) =>
              updateLanguages(sourceLang, e.target.value as LanguageCode)
            }
            className="transition-ui min-h-[44px] min-w-0 flex-1 rounded-[6px] border px-2 text-[0.75rem] font-semibold"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-control)",
              color: "var(--text-primary)",
            }}
          >
            {langCodes.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_META[code].label}
              </option>
            ))}
          </select>
        </div>

        {showMockBanner ? (
          <div
            role="status"
            className="mb-3 rounded-[6px] border px-3 py-2 text-[0.75rem] leading-[1.45]"
            style={{
              backgroundColor: "var(--status-warning-bg)",
              borderColor: "var(--status-warning)",
              color: "var(--status-warning)",
            }}
          >
            Preview mode: backend is running without GEMINI_API_KEY or OPENAI_API_KEY, so sample captions are shown.
          </div>
        ) : null}

        {status === "paused" ? (
          <div
            role="status"
            className="mb-3 flex items-start gap-2 rounded-[6px] border px-3 py-2.5 text-[0.8125rem] leading-[1.45]"
            style={{
              backgroundColor: "var(--status-warning-bg)",
              borderColor: "var(--status-warning)",
              color: "var(--status-warning)",
            }}
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Listening paused. Audio from the meeting tab is not being transcribed.
            </span>
          </div>
        ) : null}

        {status === "reconnecting" ? (
          <div
            role="status"
            className="mb-3 flex items-start gap-2 rounded-[6px] border px-3 py-2.5 text-[0.8125rem] leading-[1.45]"
            style={{
              backgroundColor: "var(--status-warning-bg)",
              borderColor: "var(--status-warning)",
              color: "var(--status-warning)",
            }}
          >
            <RefreshIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Connection lost. Reconnecting to transcription server (attempt {reconnectAttempt})...
            </span>
          </div>
        ) : null}

        {status === "error" || (errorMessage && status !== "idle") ? (
          <div
            role="alert"
            className="mb-3 rounded-[6px] border px-3 py-2.5 text-[0.8125rem] leading-[1.45]"
            style={{
              backgroundColor: "var(--status-error-bg)",
              borderColor: "var(--status-error)",
              color: "var(--status-error)",
            }}
          >
            <div className="flex items-start gap-2">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {errorMessage || "Could not connect to the transcription server."}
                </p>
                {status === "error" ? (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="transition-ui mt-2 inline-flex min-h-[44px] items-center rounded-[6px] border px-3 text-[0.8125rem] font-semibold"
                    style={{
                      borderColor: "var(--status-error)",
                      color: "var(--status-error)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    Retry connection
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {hasContent ? (
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2
              className="text-[0.75rem] font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              Original {sourceMeta.label} above, {targetMeta.label} below
            </h2>
            <button
              type="button"
              onClick={clearTranscript}
              className="transition-ui inline-flex min-h-[44px] items-center rounded-[6px] px-2.5 text-[0.75rem] font-semibold hover:bg-[var(--bg-recessed)]"
              style={{ color: "var(--text-secondary)" }}
            >
              Clear transcript
            </button>
          </div>
        ) : null}

        {!hasContent ? (
          <div className="py-10">
            {status === "connecting" ? (
              <div>
                <p
                  className="text-[0.9375rem] font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Connecting to meeting audio...
                </p>
                <p
                  className="mt-1.5 text-[0.8125rem] leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Keep the Google Meet tab open while audio capture initializes.
                </p>
              </div>
            ) : status === "listening" ? (
              <div>
                <p
                  className="text-[0.9375rem] font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Waiting for {sourceMeta.label} speech
                </p>
                <p
                  className="mt-1.5 text-[0.8125rem] leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Audio passthrough is active so you can continue hearing the meeting. Spoken sentences appear here as they are detected.
                </p>
              </div>
            ) : (
              <div>
                <h2
                  className="text-[0.9375rem] font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  No captions yet
                </h2>
                <p
                  className="mt-1.5 text-[0.8125rem] leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Open a meeting or video tab in Chrome, then start listening. Spoken {sourceMeta.label} appears here with {targetMeta.label} translations below each sentence.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div role="region" aria-label="Live meeting transcript">
            <div aria-live="polite" aria-relevant="additions text">
              {segments.map((segment) => (
                <TranscriptRow key={segment.id} segment={segment} />
              ))}
            </div>

            {partialText ? (
              <div
                className="mt-3 rounded-[8px] border px-3 py-2.5"
                style={{
                  backgroundColor: "var(--bg-recessed)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <p
                  className="mb-1 text-[0.75rem] font-medium"
                  style={{ color: "var(--text-muted-on-recessed)" }}
                >
                  Provisional transcript
                </p>
                <p
                  dir={sourceMeta.dir}
                  className={`transcript-en ${sourceMeta.dir === "rtl" ? "text-right" : ""}`}
                >
                  {partialText}
                </p>
              </div>
            ) : null}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {!autoScroll && hasContent ? (
        <div className="sticky bottom-3 mt-3 flex justify-center">
          <button
            type="button"
            onClick={scrollToLatest}
            className="transition-ui inline-flex min-h-[44px] items-center rounded-[6px] border px-4 text-[0.8125rem] font-semibold"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-control)",
              color: "var(--text-primary)",
              boxShadow: "var(--shadow-overlay)",
            }}
          >
            Jump to latest
          </button>
        </div>
      ) : null}
    </div>
  );
}
