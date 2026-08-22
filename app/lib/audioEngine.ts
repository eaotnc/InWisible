"use client";

import { encodeWav, float32ToInt16 } from "./wav";
import { pickMaleVoice } from "./speechVoices";
import type { Line } from "./thuiLines";

const RECORDER_WORKLET = `
class NuiRecorder extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) this.port.postMessage(new Float32Array(channel));
    return true;
  }
}
registerProcessor("nui-recorder", NuiRecorder);
`;

const UPLOAD_SAMPLE_RATE = 16000;

function downsample(input: Float32Array, from: number, to: number): Float32Array {
  if (to >= from) return input;
  const ratio = from / to;
  const output = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < output.length; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += input[j];
    output[i] = sum / Math.max(1, end - start);
  }
  return output;
}

/**
 * Owns the single `AudioContext` the app is allowed to create, and exposes one
 * mouth level that the cow polls regardless of which tier is producing sound.
 */
export class AudioEngine {
  private readonly ctx: AudioContext;
  private readonly analyser: AnalyserNode;
  private readonly samples = new Uint8Array(1024);

  private micStream: MediaStream | null = null;
  private micNode: AudioWorkletNode | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private chunks: Float32Array[] = [];

  private syntheticUntil = 0;
  private workletReady: Promise<void> | null = null;

  /** Flips to false the first time iApp TTS fails so we stop paying for the round trip. */
  serverTtsAvailable = true;

  private constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.connect(ctx.destination);
  }

  /** Must be called from a user gesture so the context starts unsuspended. */
  static async create(): Promise<AudioEngine> {
    const ctx = new AudioContext();
    if (ctx.state === "suspended") await ctx.resume();
    const engine = new AudioEngine(ctx);
    await engine.unlockMicrophone();
    return engine;
  }

  /** Ask for mic permission, then release the device so SpeechRecognition can use it. */
  async unlockMicrophone(): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // Permission denied: the recogniser will surface that on first listen.
    }
  }

  /** Free the speaker path so the browser recogniser can capture the mic. */
  async prepareToListen(browserAsr: boolean): Promise<void> {
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    if (browserAsr && this.ctx.state === "running") await this.ctx.suspend();
  }

  async finishListening(): Promise<void> {
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  getMouthLevel = (): number => {
    if (performance.now() < this.syntheticUntil) {
      // Speech synthesis does not flow through WebAudio, so approximate a jaw.
      return 0.35 + 0.35 * Math.abs(Math.sin(performance.now() / 90));
    }
    this.analyser.getByteTimeDomainData(this.samples);
    let sum = 0;
    for (let i = 0; i < this.samples.length; i += 1) {
      const deviation = (this.samples[i] - 128) / 128;
      sum += deviation * deviation;
    }
    return Math.min(1, Math.sqrt(sum / this.samples.length) * 4.5);
  };

  async playUrl(url: string): Promise<void> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Audio ${url} returned ${response.status}`);
    await this.playArrayBuffer(await response.arrayBuffer());
  }

  async playArrayBuffer(data: ArrayBuffer): Promise<void> {
    const buffer = await this.ctx.decodeAudioData(data);
    await new Promise<void>((resolve) => {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.analyser);
      source.onended = () => resolve();
      source.start();
    });
  }

  /**
   * Speaks Thai through the best tier still working: the Kaitom voice, then the
   * pre-rendered recording of this exact line, then the browser's own voice.
   */
  async speakThai(line: Line): Promise<void> {
    // Prefer the male Niwat bank so new lines never fall through to a female
    // browser voice (macOS Thai is usually Kanya).
    for (const extension of ["mp3", "wav"]) {
      try {
        return await this.playUrl(`/audio/th/${line.id}.${extension}?v=niwat`);
      } catch {
        continue;
      }
    }

    if (this.serverTtsAvailable) {
      try {
        const response = await fetch("/api/say", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: line.text }),
        });
        if (response.ok) return await this.playArrayBuffer(await response.arrayBuffer());
        this.serverTtsAvailable = false;
      } catch {
        this.serverTtsAvailable = false;
      }
    }

    await this.speakWithBrowser(line.text);
  }

  private speakWithBrowser(text: string): Promise<void> {
    if (typeof speechSynthesis === "undefined") return Promise.resolve();
    return new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "th-TH";
      utterance.rate = 0.95;
      const male = pickMaleVoice("th-TH");
      if (male) utterance.voice = male;
      const stop = () => {
        this.syntheticUntil = 0;
        resolve();
      };
      utterance.onend = stop;
      utterance.onerror = stop;
      this.syntheticUntil = performance.now() + 15000;
      speechSynthesis.speak(utterance);
    });
  }

  async startRecording(): Promise<void> {
    this.chunks = [];
    this.micStream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });

    if (!this.workletReady) {
      const url = URL.createObjectURL(new Blob([RECORDER_WORKLET], { type: "text/javascript" }));
      this.workletReady = this.ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
    }
    await this.workletReady;

    this.micSource = this.ctx.createMediaStreamSource(this.micStream);
    this.micNode = new AudioWorkletNode(this.ctx, "nui-recorder");
    this.micNode.port.onmessage = (event) => this.chunks.push(event.data as Float32Array);
    // Routed to the analyser (not the speakers) so the cow reacts without feedback.
    this.micSource.connect(this.micNode);
    this.micSource.connect(this.analyser);
    this.analyser.disconnect();
  }

  /** Returns a mono 16 kHz WAV, the format iApp ASR accepts. */
  stopRecording(): Blob {
    this.micSource?.disconnect();
    this.micNode?.disconnect();
    this.micNode = null;
    this.micSource = null;
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
    this.analyser.connect(this.ctx.destination);

    const total = this.chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const merged = new Float32Array(total);
    let offset = 0;
    for (const chunk of this.chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    this.chunks = [];

    const reduced = downsample(merged, this.ctx.sampleRate, UPLOAD_SAMPLE_RATE);
    return new Blob([encodeWav(float32ToInt16(reduced), UPLOAD_SAMPLE_RATE)], { type: "audio/wav" });
  }
}
