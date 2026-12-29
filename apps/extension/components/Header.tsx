import { useEffect, useState } from "react";
import { useMeetingStore } from "@/stores/meeting.store";
import { MoonIcon, SlidersIcon, SunIcon } from "./Icons";

function formatElapsed(startedAt: number | null): string {
  if (!startedAt) return "00:00:00";
  const totalSeconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

interface HeaderProps {
  onOpenSettings: (trigger: HTMLButtonElement | null) => void;
}

export function Header({ onOpenSettings }: HeaderProps) {
  const status = useMeetingStore((s) => s.status);
  const startedAt = useMeetingStore((s) => s.startedAt);
  const theme = useMeetingStore((s) => s.settings.theme);
  const updateTheme = useMeetingStore((s) => s.updateTheme);
  const [elapsed, setElapsed] = useState("00:00:00");

  useEffect(() => {
    if (status !== "listening" || !startedAt) {
      if (status === "idle") {
        setElapsed("00:00:00");
      }
      return;
    }
    setElapsed(formatElapsed(startedAt));
    const timer = window.setInterval(() => {
      setElapsed(formatElapsed(startedAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status, startedAt]);

  const effectiveIsDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const toggleTheme = () => {
    updateTheme(effectiveIsDark ? "light" : "dark");
  };

  const statusText =
    status === "listening"
      ? "Listening"
      : status === "paused"
        ? "Paused"
        : status === "connecting"
          ? "Connecting"
          : status === "reconnecting"
            ? "Reconnecting"
            : status === "error"
              ? "Error"
              : "Idle";

  return (
    <header
      className="shrink-0 z-20 border-b panel-pad"
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex min-h-[56px] items-center justify-between gap-2 py-2">
        <div className="min-w-0">
          <h1
            className="truncate text-[0.9375rem] font-semibold tracking-[-0.01em]"
            style={{ color: "var(--text-primary)", lineHeight: 1.3 }}
          >
            AI Meeting Copilot
          </h1>
          <div className="mt-0.5 flex items-center gap-2 text-[0.75rem] font-medium leading-[1.4]">
            {status === "listening" ? (
              <span
                className="inline-flex items-center gap-1.5"
                style={{ color: "var(--status-live)" }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--status-live)" }}
                />
                <span>{statusText}</span>
                <span
                  className="font-source tabular-nums"
                  style={{ color: "var(--text-muted)" }}
                >
                  {elapsed}
                </span>
              </span>
            ) : status === "paused" || status === "reconnecting" ? (
              <span style={{ color: "var(--status-warning)" }}>{statusText}</span>
            ) : status === "error" ? (
              <span style={{ color: "var(--status-error)" }}>{statusText}</span>
            ) : (
              <span style={{ color: "var(--text-muted)" }}>{statusText}</span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={effectiveIsDark ? "Switch to light theme" : "Switch to dark theme"}
            className="transition-ui inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-transparent hover:bg-[var(--bg-recessed)] active:bg-[var(--border-subtle)]"
            style={{ color: "var(--text-primary)" }}
          >
            {effectiveIsDark ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            type="button"
            onClick={(e) => onOpenSettings(e.currentTarget)}
            aria-label="Open settings"
            className="transition-ui inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-transparent hover:bg-[var(--bg-recessed)] active:bg-[var(--border-subtle)]"
            style={{ color: "var(--text-primary)" }}
          >
            <SlidersIcon />
          </button>
        </div>
      </div>
    </header>
  );
}
