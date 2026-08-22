"use client";

type RecognitionResult = { 0: { transcript: string }; length: number };

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

/** Errors that mean the recogniser will never work here, as opposed to "try again". */
const FATAL_ERRORS = new Set(["not-allowed", "service-not-allowed", "audio-capture", "network"]);

type RecognitionConstructor = new () => Recognition;

function constructor(): RecognitionConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export function browserAsrSupported(): boolean {
  return constructor() !== undefined;
}

/**
 * Mandarin recognition using the browser's built-in Speech Recognition API.
 * Audio stays in that browser flow; the app server receives only the transcript.
 */
export class BrowserAsrSession {
  private recognition: Recognition | null = null;
  private transcript = "";
  private finished: Promise<string> | null = null;
  private declareUnusable!: () => void;

  /** True once the browser has told us this recogniser cannot work at all. */
  unusable = false;

  /** Resolves only if the recogniser turns out to be unusable on this machine. */
  readonly whenUnusable = new Promise<void>((resolve) => {
    this.declareUnusable = () => {
      this.unusable = true;
      resolve();
    };
  });

  start(): void {
    const Ctor = constructor();
    if (!Ctor) {
      this.declareUnusable();
      return;
    }

    const recognition = new Ctor();
    recognition.lang = "zh-CN";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    this.transcript = "";
    this.recognition = recognition;
    this.finished = new Promise<string>((resolve) => {
      recognition.onresult = (event) => {
        let text = "";
        for (let i = 0; i < event.results.length; i += 1) {
          text += event.results[i][0].transcript;
        }
        this.transcript = text;
      };
      recognition.onerror = (event) => {
        if (FATAL_ERRORS.has(event.error ?? "")) this.declareUnusable();
        resolve(this.transcript);
      };
      recognition.onend = () => resolve(this.transcript);
    });

    try {
      recognition.start();
    } catch {
      this.declareUnusable();
    }
  }

  async stop(): Promise<string> {
    if (!this.recognition || !this.finished) return "";
    this.recognition.stop();
    const result = await Promise.race([
      this.finished,
      new Promise<string>((resolve) => setTimeout(() => resolve(this.transcript), 2500)),
    ]);
    this.recognition = null;
    this.finished = null;
    return result;
  }
}
