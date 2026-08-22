"use client";

import { pickMaleVoice } from "./speechVoices";
import type { Line } from "./thuiLines";

/**
 * Plays the pre-rendered voice bank through one AudioContext and exposes an
 * audio level that drives the cow's head and speech balloon.
 */
export class AudioEngine {
  private readonly ctx: AudioContext;
  private readonly analyser: AnalyserNode;
  private readonly samples = new Uint8Array(1024);

  private syntheticUntil = 0;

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
   * Uses the committed male Thai recording first, then the browser's male voice.
   */
  async speakThai(line: Line): Promise<void> {
    try {
      return await this.playUrl(`/audio/th/${line.id}.mp3?v=niwat`);
    } catch {
      // Dynamic or not-yet-bundled lines fall back to the browser voice.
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
}
