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

interface DirectCaptureCallbacks {
  onStatus: (payload: {
    status: SessionStatus;
    mode?: AiMode;
    startedAt?: number | null;
    reconnectAttempt?: number;
    errorMessage?: string | null;
  }) => void;
  onPartial: (segmentId: string, text: string) => void;
  onTranscriptCompleted: (segmentId: string, text: string, timestamp: string) => void;
  onTranslationCompleted: (
    segmentId: string,
    original: string,
    translated: string,
    timestamp: string,
    mode: AiMode,
  ) => void;
  onTranslationFailed: (segmentId: string, message: string) => void;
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

// Fallback capture when Chrome blocks tabCapture.getMediaStreamId due to activeTab
// invocation rules inside the Side Panel. Lets the user pick the Google Meet tab
// directly with Chrome's native audio-share dialog (video track is stopped immediately).
export class DirectDisplayCaptureSession {
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private paused = false;
  private stoppedByUser = true;
  private sequence = 0;
  private reconnectAttempt = 0;
  private startedAt: number | null = null;
  private wsUrl = "";
  private token = "";
  private mode: AiMode = "mock";
  private sourceLang: LanguageCode = "en";
  private targetLang: LanguageCode = "id";

  constructor(private readonly callbacks: DirectCaptureCallbacks) {}

  async start(opts: {
    wsUrl: string;
    sourceLang: LanguageCode;
    targetLang: LanguageCode;
    getSession: () => Promise<{ token: string; mode: AiMode }>;
  }): Promise<void> {
    this.stop();
    this.stoppedByUser = false;
    this.paused = false;
    this.sequence = 0;
    this.reconnectAttempt = 0;
    this.wsUrl = opts.wsUrl;
    this.sourceLang = opts.sourceLang;
    this.targetLang = opts.targetLang;

    this.callbacks.onStatus({ status: "connecting", errorMessage: null });

    // Call getDisplayMedia before any async network request so the click gesture stays valid.
    const displayStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
    });

    // Drop the video track immediately; only tab audio is processed.
    displayStream.getVideoTracks().forEach((track) => track.stop());

    const audioTracks = displayStream.getAudioTracks();
    if (audioTracks.length === 0) {
      displayStream.getTracks().forEach((track) => track.stop());
      throw new Error(
        "No tab audio was shared. When choosing the Google Meet tab, turn on \"Share tab audio\" and try again.",
      );
    }

    const session = await opts.getSession();
    this.token = session.token;
    this.mode = session.mode;

    this.stream = displayStream;
    audioTracks[0]?.addEventListener("ended", () => {
      if (!this.stoppedByUser) {
        this.stop();
      }
    });

    const ctx = new AudioContext();
    this.audioContext = ctx;
    const workletUrl =
      typeof chrome !== "undefined" && chrome.runtime?.getURL
        ? chrome.runtime.getURL("audio-worklet.js")
        : "/audio-worklet.js";
    await ctx.audioWorklet.addModule(workletUrl);

    const source = ctx.createMediaStreamSource(displayStream);
    this.sourceNode = source;

    const processor = new AudioWorkletNode(ctx, "pcm16-resampler", {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      processorOptions: {
        targetSampleRate: AUDIO_SAMPLE_RATE,
        chunkSamples: AUDIO_CHUNK_SAMPLES,
      },
    });
    this.workletNode = processor;

    processor.port.onmessage = (event) => {
      if (this.paused || this.stoppedByUser) return;
      if (event.data?.type === "pcm16" && event.data.buffer instanceof ArrayBuffer) {
        const audio = arrayBufferToBase64(event.data.buffer);
        this.sequence += 1;
        this.sendWs({ type: "audio.chunk", audio, sequence: this.sequence });
      }
    };

    source.connect(processor);
    this.connectSocket();
  }

  private sendWs(event: ClientWsEvent): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(event));
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private teardownSocket(): void {
    this.clearReconnectTimer();
    if (this.socket) {
      this.socket.onopen = null;
      this.socket.onmessage = null;
      this.socket.onerror = null;
      this.socket.onclose = null;
      if (
        this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING
      ) {
        this.socket.close(1000, "Session stopped");
      }
      this.socket = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.stoppedByUser || !this.stream) return;
    if (this.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
      this.stop("error", "Connection lost. Could not reconnect to the transcription server.");
      return;
    }
    this.reconnectAttempt += 1;
    this.callbacks.onStatus({
      status: "reconnecting",
      reconnectAttempt: this.reconnectAttempt,
      errorMessage: null,
    });
    const delayMs = Math.min(1000 * 2 ** (this.reconnectAttempt - 1), 10000);
    this.clearReconnectTimer();
    this.reconnectTimer = window.setTimeout(() => this.connectSocket(), delayMs);
  }

  private connectSocket(): void {
    this.teardownSocket();
    const params = new URLSearchParams({
      token: this.token,
      sourceLang: this.sourceLang,
      targetLang: this.targetLang,
    });
    const ws = new WebSocket(`${this.wsUrl}/ws/transcribe?${params.toString()}`);
    this.socket = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      if (!this.startedAt) this.startedAt = Date.now();
      this.callbacks.onStatus({
        status: this.paused ? "paused" : "listening",
        mode: this.mode,
        startedAt: this.startedAt,
        reconnectAttempt: 0,
        errorMessage: null,
      });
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
          this.mode = parsed.mode;
          this.callbacks.onStatus({
            status: this.paused ? "paused" : "listening",
            mode: this.mode,
            startedAt: this.startedAt,
            errorMessage: null,
          });
          break;
        case "transcript.partial":
          this.callbacks.onPartial(parsed.segmentId, parsed.text);
          break;
        case "transcript.completed":
          this.callbacks.onTranscriptCompleted(
            parsed.segmentId,
            parsed.text,
            parsed.timestamp,
          );
          break;
        case "translation.completed":
          this.callbacks.onTranslationCompleted(
            parsed.segmentId,
            parsed.original,
            parsed.translated,
            parsed.timestamp,
            parsed.mode,
          );
          break;
        case "translation.failed":
          this.callbacks.onTranslationFailed(parsed.segmentId, parsed.message);
          break;
        case "error":
          if (parsed.code === "UNAUTHORIZED") {
            this.stop("error", parsed.message);
            return;
          }
          this.callbacks.onStatus({
            status: this.paused ? "paused" : "listening",
            errorMessage: parsed.message,
          });
          break;
        case "pong":
          break;
      }
    };

    ws.onclose = () => {
      if (!this.stoppedByUser) {
        this.scheduleReconnect();
      }
    };
  }

  pause(): void {
    if (this.stoppedByUser) return;
    this.paused = true;
    this.workletNode?.port.postMessage({ paused: true });
    this.sendWs({ type: "audio.pause" });
    this.callbacks.onStatus({ status: "paused", errorMessage: null });
  }

  resume(): void {
    if (this.stoppedByUser) return;
    this.paused = false;
    this.workletNode?.port.postMessage({ paused: false });
    this.sendWs({ type: "audio.resume" });
    this.callbacks.onStatus({ status: "listening", errorMessage: null });
  }

  stop(nextStatus: SessionStatus = "idle", errorMessage: string | null = null): void {
    this.stoppedByUser = true;
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendWs({ type: "audio.stop" });
    }
    this.teardownSocket();
    if (this.workletNode) {
      this.workletNode.port.onmessage = null;
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    this.paused = false;
    this.startedAt = null;
    this.sequence = 0;
    this.reconnectAttempt = 0;
    this.callbacks.onStatus({
      status: nextStatus,
      startedAt: null,
      reconnectAttempt: 0,
      errorMessage,
    });
  }

  isActive(): boolean {
    return !this.stoppedByUser;
  }
}
