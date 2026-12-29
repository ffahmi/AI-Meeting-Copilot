// Resamples captured tab audio to mono PCM16 at 24kHz for Realtime transcription.
// Kept dependency-free so it runs inside AudioWorkletGlobalScope.
class Pcm16ResamplerProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const opts = options.processorOptions || {};
    this.targetSampleRate = opts.targetSampleRate || 24000;
    this.chunkSamples = opts.chunkSamples || 4800; // 200ms at 24kHz
    this.sourceSampleRate = sampleRate;
    this.ratio = this.sourceSampleRate / this.targetSampleRate;
    this.phase = 0;
    this.outputBuffer = new Int16Array(this.chunkSamples);
    this.outputOffset = 0;
    this.paused = false;

    this.port.onmessage = (event) => {
      if (event.data && typeof event.data.paused === "boolean") {
        this.paused = event.data.paused;
      }
    };
  }

  process(inputs) {
    if (this.paused) {
      return true;
    }

    const input = inputs[0];
    if (!input || input.length === 0) {
      return true;
    }

    const channelCount = input.length;
    const frameCount = input[0].length;
    if (frameCount === 0) {
      return true;
    }

    // Mix all input channels to mono.
    const mono = new Float32Array(frameCount);
    for (let ch = 0; ch < channelCount; ch += 1) {
      const data = input[ch];
      for (let i = 0; i < frameCount; i += 1) {
        mono[i] += data[i] / channelCount;
      }
    }

    // Linear resampling to targetSampleRate.
    while (this.phase < frameCount) {
      const idx = Math.floor(this.phase);
      const frac = this.phase - idx;
      const s0 = mono[idx];
      const s1 = idx + 1 < frameCount ? mono[idx + 1] : s0;
      const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
      this.outputBuffer[this.outputOffset] =
        sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff);
      this.outputOffset += 1;

      if (this.outputOffset >= this.chunkSamples) {
        const chunk = this.outputBuffer.slice(0);
        this.port.postMessage({ type: "pcm16", buffer: chunk.buffer }, [chunk.buffer]);
        this.outputOffset = 0;
      }

      this.phase += this.ratio;
    }

    this.phase -= frameCount;
    return true;
  }
}

registerProcessor("pcm16-resampler", Pcm16ResamplerProcessor);
