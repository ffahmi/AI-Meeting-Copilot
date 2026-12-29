import { PauseIcon, PlayIcon, StopIcon } from "./Icons";
import { useMeetingStore } from "@/stores/meeting.store";

interface SessionControlsProps {
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export function SessionControls({
  onStart,
  onPause,
  onResume,
  onStop,
}: SessionControlsProps) {
  const status = useMeetingStore((s) => s.status);
  const isIdle = status === "idle" || status === "error";
  const isConnecting = status === "connecting";

  return (
    <footer
      className="shrink-0 z-10 border-t panel-pad py-3"
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="reading-measure">
        {isIdle ? (
          <div>
            <button
              type="button"
              onClick={onStart}
              className="transition-ui inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] px-4 text-[0.875rem] font-semibold hover:bg-[var(--accent-hover)]"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-ink)",
              }}
            >
              <PlayIcon />
              <span>Start listening</span>
            </button>
            <p
              className="mt-2 text-center text-[0.75rem] leading-[1.4]"
              style={{ color: "var(--text-muted)" }}
            >
              Audio is not saved. Start only after meeting consent.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {status === "paused" ? (
              <button
                type="button"
                onClick={onResume}
                className="transition-ui inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[6px] px-3 text-[0.875rem] font-semibold hover:bg-[var(--accent-hover)]"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--accent-ink)",
                }}
              >
                <PlayIcon />
                <span>Resume</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onPause}
                disabled={isConnecting || status === "reconnecting"}
                className="transition-ui inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[6px] border px-3 text-[0.875rem] font-semibold hover:bg-[var(--bg-recessed)] disabled:opacity-55"
                style={{
                  borderColor: "var(--border-control)",
                  color: "var(--text-primary)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <PauseIcon />
                <span>{isConnecting ? "Connecting..." : "Pause"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStop}
              className="transition-ui inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[6px] border px-3 text-[0.875rem] font-semibold hover:bg-[var(--status-error-bg)]"
              style={{
                borderColor: "var(--status-error)",
                color: "var(--status-error)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <StopIcon />
              <span>Stop listening</span>
            </button>
          </div>
        )}
      </div>
    </footer>
  );
}
