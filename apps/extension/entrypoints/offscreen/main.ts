import {
  AUDIO_CHUNK_SAMPLES,
  AUDIO_SAMPLE_RATE,
  MAX_RECONNECT_ATTEMPTS,
  type AiMode,
  type ClientWsEvent,
  type LanguageCode,
  type ServerWsEvent,
  type SessionStatus,
} from "@copilot/shared";
import type { ExtensionEventMessage, OffscreenCommand } from "@/services/messages";

interface SessionState {
  status: SessionStatus;
  mode: AiMode;
  tabId: number | null;
  startedAt: number | null;
  wsUrl: string;
  apiBaseUrl: string;
  token: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  paused: boolean;
  sequence: number;
  reconnectAttempt: number;
  stoppedByUser: boolean;
}

const state: SessionState = {
  status: "idle",
  mode: "mock",
  tabId: null,
  startedAt: null,
  wsUrl: "",
  apiBaseUrl: "",
  token: "",
  sourceLang: "en",
  targetLang: "id",
  paused: false,
  sequence: 0,
  reconnectAttempt: 0,
  stoppedByUser: true,
};

let mediaStream: MediaStream | null = null;
let audioContext: AudioContext | null = null;
let workletNode: AudioWorkletNode | null = null;
let sourceNode: MediaStreamAudioSourceNode | null = null;
let socket: WebSocket | null = null;
let reconnectTimer: number | null = null;

function broadcast(message: ExtensionEventMessage): void {
  chrome.runtime.sendMessage(message).catch(() => {
    // Side panel may be closed; safe to ignore.
  });
}

function emitStatus(errorMessage: string | null = null): void {
  broadcast({
    type: "copilot.status",
    status: state.status,
    mode: state.mode,
    tabId: state.tabId,
    startedAt: state.startedAt,
    reconnectAttempt: state.reconnectAttempt,
    errorMessage,
  });
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function sendWs(event: ClientWsEvent): void {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(event));
  }
}

function clearReconnectTimer(): void {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function teardownAudio(): void {
  if (workletNode) {
    workletNode.port.onmessage = null;
    workletNode.disconnect();
    workletNode = null;
  }
  if (sourceNode) {
    sourceNode.disconnect();
    sourceNode = null;
  }
  if (audioContext) {
    audioContext.close().catch(() => {});
    audioContext = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
}

function teardownSocket(): void {
  clearReconnectTimer();
  if (socket) {
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    if (
      socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CONNECTING
    ) {
      socket.close(1000, "Session stopped");
    }
    socket = null;
  }
}

function stopSession(nextStatus: SessionStatus = "idle", errorMessage: string | null = null): void {
  state.stoppedByUser = true;
  if (socket && socket.readyState === WebSocket.OPEN) {
    sendWs({ type: "audio.stop" });
  }
  teardownSocket();
  teardownAudio();
  state.status = nextStatus;
  state.paused = false;
  state.tabId = null;
  state.startedAt = null;
  state.sequence = 0;
  state.reconnectAttempt = 0;
  emitStatus(errorMessage);
}

function scheduleReconnect(): void {
  if (state.stoppedByUser || !mediaStream) return;
  if (state.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
    stopSession(
      "error",
      "Connection lost. Could not reconnect to the transcription server after multiple attempts.",
    );
    return;
  }

  state.reconnectAttempt += 1;
  state.status = "reconnecting";
  emitStatus(null);

  const delayMs = Math.min(1000 * 2 ** (state.reconnectAttempt - 1), 10000);
  clearReconnectTimer();
  reconnectTimer = window.setTimeout(() => {
    connectSocket();
  }, delayMs);
}

function connectSocket(): void {
  teardownSocket();
  const params = new URLSearchParams({
    token: state.token,
    sourceLang: state.sourceLang,
    targetLang: state.targetLang,
  });
  const wsTarget = `${state.wsUrl}/ws/transcribe?${params.toString()}`;
  const ws = new WebSocket(wsTarget);
  socket = ws;

  ws.onopen = () => {
    state.reconnectAttempt = 0;
    state.status = state.paused ? "paused" : "listening";
    if (!state.startedAt) {
      state.startedAt = Date.now();
    }
    emitStatus(null);
  };

  ws.onmessage = (event) => {
    let parsed: ServerWsEvent;
    try {
      parsed = JSON.parse(String(event.data)) as ServerWsEvent;
    } catch {
      return;
    }

    switch (parsed.type) {
      case "session.ready":
        state.mode = parsed.mode;
        emitStatus(null);
        break;
      case "transcript.partial":
        broadcast({
          type: "copilot.partial",
          segmentId: parsed.segmentId,
          text: parsed.text,
          timestamp: parsed.timestamp,
        });
        break;
      case "transcript.completed":
        broadcast({
          type: "copilot.transcriptCompleted",
          segmentId: parsed.segmentId,
          text: parsed.text,
          timestamp: parsed.timestamp,
        });
        break;
      case "translation.completed":
        broadcast({
          type: "copilot.translationCompleted",
          segmentId: parsed.segmentId,
          original: parsed.original,
          translated: parsed.translated,
          timestamp: parsed.timestamp,
          mode: parsed.mode,
        });
        break;
      case "translation.failed":
        broadcast({
          type: "copilot.translationFailed",
          segmentId: parsed.segmentId,
          message: parsed.message,
        });
        break;
      case "error":
        if (parsed.code === "UNAUTHORIZED") {
          stopSession("error", parsed.message);
          return;
        }
        emitStatus(parsed.message);
        break;
      case "pong":
        break;
    }
  };

  ws.onerror = () => {
    // Wait for onclose to decide reconnect vs stop.
  };

  ws.onclose = () => {
    if (!state.stoppedByUser) {
      scheduleReconnect();
    }
  };
}

async function startSession(command: Extract<OffscreenCommand, { type: "offscreen.start" }>): Promise<void> {
  stopSession("idle", null);

  state.stoppedByUser = false;
  state.status = "connecting";
  state.mode = command.mode;
  state.tabId = command.tabId;
  state.wsUrl = command.wsUrl;
  state.apiBaseUrl = command.apiBaseUrl;
  state.token = command.token;
  state.sourceLang = command.sourceLang;
  state.targetLang = command.targetLang;
  state.paused = false;
  state.sequence = 0;
  state.reconnectAttempt = 0;
  emitStatus(null);

  try {
    // Capture tab audio via the stream ID granted from a user gesture.
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: "tab",
          chromeMediaSourceId: command.streamId,
        },
      } as MediaTrackConstraints,
      video: false,
    });
    mediaStream = stream;

    const ctx = new AudioContext();
    audioContext = ctx;
    await ctx.audioWorklet.addModule(chrome.runtime.getURL("audio-worklet.js"));

    const source = ctx.createMediaStreamSource(stream);
    sourceNode = source;

    // Audio passthrough keeps Google Meet audible while capturing tab audio.
    source.connect(ctx.destination);

    const processor = new AudioWorkletNode(ctx, "pcm16-resampler", {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      processorOptions: {
        targetSampleRate: AUDIO_SAMPLE_RATE,
        chunkSamples: AUDIO_CHUNK_SAMPLES,
      },
    });
    workletNode = processor;

    processor.port.onmessage = (event) => {
      if (state.paused || state.stoppedByUser) return;
      if (event.data?.type === "pcm16" && event.data.buffer instanceof ArrayBuffer) {
        const audio = arrayBufferToBase64(event.data.buffer);
        state.sequence += 1;
        sendWs({
          type: "audio.chunk",
          audio,
          sequence: state.sequence,
        });
      }
    };

    source.connect(processor);
    connectSocket();
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Could not capture audio from this tab. Open Google Meet and try again.";
    stopSession("error", message);
    throw err;
  }
}

chrome.runtime.onMessage.addListener((message: OffscreenCommand, _sender, sendResponse) => {
  if (!message || typeof message !== "object" || !("type" in message)) {
    return false;
  }

  switch (message.type) {
    case "offscreen.start":
      startSession(message)
        .then(() => sendResponse({ status: state.status, mode: state.mode }))
        .catch((err) =>
          sendResponse({
            status: "error",
            error: err instanceof Error ? err.message : "Failed to start capture.",
          }),
        );
      return true;
    case "offscreen.pause":
      if (state.status === "listening") {
        state.paused = true;
        state.status = "paused";
        workletNode?.port.postMessage({ paused: true });
        sendWs({ type: "audio.pause" });
        emitStatus(null);
      }
      sendResponse({ ok: true });
      return false;
    case "offscreen.resume":
      if (state.status === "paused") {
        state.paused = false;
        state.status = "listening";
        workletNode?.port.postMessage({ paused: false });
        sendWs({ type: "audio.resume" });
        emitStatus(null);
      }
      sendResponse({ ok: true });
      return false;
    case "offscreen.stop":
      stopSession("idle", null);
      sendResponse({ ok: true });
      return false;
    case "offscreen.getState":
      sendResponse({
        status: state.status,
        mode: state.mode,
        tabId: state.tabId,
        startedAt: state.startedAt,
        reconnectAttempt: state.reconnectAttempt,
      });
      return false;
    default:
      return false;
  }
});
