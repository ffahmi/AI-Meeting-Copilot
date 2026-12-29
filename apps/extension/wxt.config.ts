import { defineConfig } from "wxt";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  outDir: "dist",
  vite: () => ({
    plugins: [react(), tailwindcss()],
  }),
  manifest: {
    name: "AI Meeting Copilot",
    version: "0.2.0",
    description: "Real-time multilingual meeting caption and phrasing assistant",
    permissions: ["activeTab", "tabCapture", "offscreen", "storage", "sidePanel", "tabs"],
    host_permissions: [
      "http://127.0.0.1:3001/*",
      "http://localhost:3001/*",
      "https://meet.google.com/*",
    ],
    action: {
      default_title: "Open AI Meeting Copilot",
    },
    side_panel: {
      default_path: "sidepanel.html",
    },
    icons: {
      16: "icon/16.png",
      32: "icon/32.png",
      48: "icon/48.png",
      128: "icon/128.png",
    },
  },
});
