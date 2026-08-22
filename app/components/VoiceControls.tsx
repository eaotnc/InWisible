"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./VoiceControls.module.css";

function getSpeechRecognition(): SpeechRecognitionConstructor | undefined {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition;
}

export type VoiceLang = "en-US" | "th-TH" | "zh-CN";

const VOICE_LANGS: { id: VoiceLang; label: string }[] = [
  { id: "en-US", label: "EN" },
  { id: "th-TH", label: "TH" },
  { id: "zh-CN", label: "ZH" },
];

function voiceForLang(lang: VoiceLang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang === lang) ??
    voices.find((voice) => voice.lang.startsWith(lang.split("-")[0] ?? lang))
  );
}

export function speak(text: string, lang: VoiceLang) {
  if (!text.trim()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  const matched = voiceForLang(lang);
  if (matched) utterance.voice = matched;
  window.speechSynthesis.speak(utterance);
}

export function VoiceToolbar({
  lang,
  onLangChange,
}: {
  lang: VoiceLang;
  onLangChange: (lang: VoiceLang) => void;
}) {
  return (
    <div className={styles.voiceBar}>
      <span className={styles.voiceHint}>Voice</span>
      <div className={styles.langToggle} role="group" aria-label="Speech language">
        {VOICE_LANGS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`${styles.langBtn} ${lang === option.id ? styles.langBtnActive : ""}`}
            onClick={() => onLangChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function LiveCaption({
  listening,
  text,
}: {
  listening: boolean;
  text: string;
}) {
  if (!listening) return null;
  return (
    <p className={styles.liveCaption} aria-live="polite">
      <span className={styles.liveDot} aria-hidden="true" />
      <span className={styles.liveText}>{text.trim() || "Listening…"}</span>
    </p>
  );
}

export function VoiceButtons({
  value,
  lang,
  onChange,
  listenLabel = "Dictate",
  speakLabel = "Speak",
}: {
  value: string;
  lang: VoiceLang;
  onChange?: (next: string) => void;
  listenLabel?: string;
  speakLabel?: string;
}) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [interim, setInterim] = useState("");
  const recRef = useRef<SpeechRecognition | null>(null);
  const wantListenRef = useRef(false);
  const baseRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    setMounted(true);
    setSupported(Boolean(getSpeechRecognition()));
  }, []);

  const stop = useCallback(() => {
    wantListenRef.current = false;
    recRef.current?.stop();
    recRef.current = null;
    setListening(false);
    setInterim("");
  }, []);

  useEffect(() => () => stop(), [stop]);

  function startListening() {
    const Ctor = getSpeechRecognition();
    if (!Ctor || !onChangeRef.current) return;

    baseRef.current = value.trim() ? `${value.trim()} ` : "";
    setInterim("");
    wantListenRef.current = true;

    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let nextInterim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          baseRef.current = `${baseRef.current}${piece}`.replace(/\s+/g, " ");
          if (!baseRef.current.endsWith(" ")) {
            baseRef.current += " ";
          }
        } else {
          nextInterim += piece;
        }
      }
      setInterim(nextInterim);
      onChangeRef.current?.(`${baseRef.current}${nextInterim}`.trimStart());
    };

    rec.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      stop();
    };

    rec.onend = () => {
      if (wantListenRef.current) {
        try {
          rec.start();
        } catch {
          stop();
        }
        return;
      }
      recRef.current = null;
      setListening(false);
      setInterim("");
    };

    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  if (!mounted) {
    return <div className={styles.voiceActions} aria-hidden="true" />;
  }

  return (
    <div className={styles.voiceCluster}>
      <div className={styles.voiceActions}>
        {onChange ? (
          <button
            type="button"
            className={`${styles.iconBtn} ${listening ? styles.iconBtnLive : ""}`}
            onClick={listening ? stop : startListening}
            disabled={!supported}
            title={
              supported
                ? listening
                  ? "Stop listening"
                  : listenLabel
                : "Speech-to-text needs Chrome, Edge, or Safari"
            }
            aria-pressed={listening}
          >
            {listening ? "Stop" : "Mic"}
          </button>
        ) : null}
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => speak(value, lang)}
          disabled={!value.trim()}
          title={speakLabel}
        >
          Speak
        </button>
      </div>
      <LiveCaption listening={listening} text={interim} />
    </div>
  );
}
