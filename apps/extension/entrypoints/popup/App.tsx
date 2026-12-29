import { useEffect, useState } from "react";
import { loadSettings } from "@/services/storage.service";

export function App() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSettings().then((settings) => {
      document.documentElement.setAttribute("data-theme", settings.theme);
    });
  }, []);

  const openPanel = async () => {
    setError(null);
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.windowId !== undefined && chrome.sidePanel?.open) {
        await chrome.sidePanel.open({ windowId: tab.windowId });
        window.close();
        return;
      }
      setError("Side panel API is unavailable in this Chrome version.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open the side panel.",
      );
    }
  };

  return (
    <main
      className="w-[280px] p-4"
      style={{
        backgroundColor: "var(--bg-canvas)",
        color: "var(--text-primary)",
      }}
    >
      <h1 className="text-[0.9375rem] font-semibold tracking-[-0.01em]">
        AI Meeting Copilot
      </h1>
      <p
        className="mt-1.5 text-[0.8125rem] leading-[1.45]"
        style={{ color: "var(--text-secondary)" }}
      >
        Live English to Indonesian captions and Indonesian to English phrasing in the Chrome side panel.
      </p>
      <button
        type="button"
        onClick={openPanel}
        className="transition-ui mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] px-4 text-[0.875rem] font-semibold hover:bg-[var(--accent-hover)]"
        style={{
          backgroundColor: "var(--accent)",
          color: "var(--accent-ink)",
        }}
      >
        Open side panel
      </button>
      {error ? (
        <p
          role="alert"
          className="mt-2 text-[0.75rem]"
          style={{ color: "var(--status-error)" }}
        >
          {error}
        </p>
      ) : null}
    </main>
  );
}
