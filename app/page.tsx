"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import SpeechBalloon from "./components/SpeechBalloon";
import ThuiCow2D from "./components/ThuiCow2D";
import ThuiCow3D from "./components/ThuiCow3D";
import type { Emotion } from "./components/ThuiCow3D";
import { AudioEngine } from "./lib/audioEngine";
import { BrowserAsrSession, browserAsrSupported } from "./lib/browserAsr";
import { CURRICULUM, WORDS_PER_ROUND, zhAudioUrl } from "./lib/curriculum";
import type { Word } from "./lib/curriculum";
import type { MatchLevel } from "./lib/match";
import { GREETING, SUMMARY, askLine, reactionLine } from "./lib/thuiLines";
import styles from "./page.module.css";

type Stage = "intro" | "playing" | "summary";
type Phase = "asking" | "waiting" | "listening" | "judging" | "reacting";
type AsrTier = "server" | "browser" | "none";

const MAX_ATTEMPTS = 2;
const LISTEN_TIMEOUT_MS = 6000;

function pickRound(): Word[] {
  return [...CURRICULUM].sort(() => Math.random() - 0.5).slice(0, WORDS_PER_ROUND);
}

let webglSupport: boolean | null = null;

function hasWebgl(): boolean {
  if (webglSupport === null) {
    try {
      webglSupport = Boolean(document.createElement("canvas").getContext("webgl2"));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

const NO_OP_SUBSCRIBE = () => () => {};

export default function Home() {
  const [stage, setStage] = useState<Stage>("intro");
  const [phase, setPhase] = useState<Phase>("asking");
  const [emotion, setEmotion] = useState<Emotion>("idle");
  const [speaking, setSpeaking] = useState(false);
  const [caption, setCaption] = useState("");
  const [heard, setHeard] = useState("");
  const [verdict, setVerdict] = useState<MatchLevel | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [stars, setStars] = useState(0);
  const [round, setRound] = useState<Word[]>([]);
  const [index, setIndex] = useState(0);
  const [asrTier, setAsrTier] = useState<AsrTier>("none");
  const [micLevel, setMicLevel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [celebrateToken, setCelebrateToken] = useState(0);
  const [cowReady, setCowReady] = useState(false);
  // Server-rendered as false so the 2D placeholder is what ships in the HTML.
  const webgl = useSyncExternalStore(NO_OP_SUBSCRIBE, hasWebgl, () => false);

  const engineRef = useRef<AudioEngine | null>(null);
  const asrRef = useRef<BrowserAsrSession | null>(null);
  const attemptsRef = useRef(0);
  const stopTimerRef = useRef<number | null>(null);

  const word = round[index];

  useEffect(() => {
    if (phase !== "listening") return;
    let frame = 0;
    const tick = () => {
      setMicLevel(engineRef.current?.getMouthLevel() ?? 0);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  const mouthLevel = useCallback(() => engineRef.current?.getMouthLevel() ?? 0, []);
  const markCowReady = useCallback(() => setCowReady(true), []);

  const say = useCallback(async (line: { id: string; text: string }) => {
    setCaption(line.text);
    setSpeaking(true);
    try {
      await engineRef.current?.speakThai(line);
    } finally {
      setSpeaking(false);
    }
  }, []);

  const ask = useCallback(
    async (next: Word) => {
      attemptsRef.current = 0;
      setRevealed(false);
      setVerdict(null);
      setHeard("");
      setPhase("asking");
      setEmotion("thinking");
      await say(askLine(next));
      setEmotion("idle");
      setPhase("waiting");
    },
    [say],
  );

  const start = useCallback(async () => {
    setBusy(true);
    try {
      const engine = await AudioEngine.create();
      engineRef.current = engine;

      const config = await fetch("/api/config")
        .then((r) => r.json())
        .catch(() => ({ serverAsr: false, serverTts: false }));
      if (!config.serverTts) engine.serverTtsAvailable = false;
      setAsrTier(config.serverAsr ? "server" : browserAsrSupported() ? "browser" : "none");

      const next = pickRound();
      setRound(next);
      setIndex(0);
      setStars(0);
      setStage("playing");
      await say(GREETING);
      await ask(next[0]);
    } finally {
      setBusy(false);
    }
  }, [ask, say]);

  const advance = useCallback(async () => {
    const nextIndex = index + 1;
    if (nextIndex >= round.length) {
      setStage("summary");
      setEmotion("happy");
      setCelebrateToken((token) => token + 1);
      await say(SUMMARY);
      return;
    }
    setIndex(nextIndex);
    await ask(round[nextIndex]);
  }, [ask, index, round, say]);

  const playModel = useCallback(async () => {
    if (!word) return;
    setRevealed(true);
    try {
      await engineRef.current?.playUrl(zhAudioUrl(word));
    } catch {
      setCaption("ยังไม่มีไฟล์เสียงคำนี้ ลองรัน npm run gen:audio ก่อนนะ");
    }
  }, [word]);

  const judge = useCallback(
    async (level: MatchLevel) => {
      setVerdict(level);
      setPhase("reacting");
      setEmotion(level === "correct" ? "happy" : level === "close" ? "thinking" : "confused");

      if (level === "correct" || level === "close") {
        setStars((value) => value + 1);
        setRevealed(true);
      }
      // A correct answer is celebrated by hearing the word; every other outcome
      // hears it after the reaction, so "listen again" lands in the right order.
      if (level === "correct") {
        setCelebrateToken((token) => token + 1);
        await playModel();
      }

      const reaction = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level,
          wordId: word.id,
          preferBank: engineRef.current?.serverTtsAvailable === false,
        }),
      })
        .then((r) => r.json())
        .catch(() => null);

      const fallbackLine = reactionLine(level);
      await say({
        id: reaction?.lineId ?? fallbackLine.id,
        text: reaction?.say ?? fallbackLine.text,
      });

      if (level !== "correct") await playModel();

      const canRetry =
        (level === "miss" || level === "silent") && attemptsRef.current < MAX_ATTEMPTS;
      if (canRetry) {
        setPhase("waiting");
        setEmotion("idle");
        return;
      }

      await advance();
    },
    [advance, playModel, say, word],
  );

  const stopListening = useCallback(async () => {
    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    setPhase("judging");
    setEmotion("thinking");
    setMicLevel(0);

    const form = new FormData();
    form.append("wordId", word.id);

    if (asrTier === "server") {
      form.append("audio", engineRef.current!.stopRecording(), "answer.wav");
    } else {
      const transcript = (await asrRef.current?.stop()) ?? "";
      if (asrRef.current?.unusable) setAsrTier("none");
      asrRef.current = null;
      form.append("text", transcript);
    }

    const result = await fetch("/api/listen", { method: "POST", body: form })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    setHeard(result?.heard ?? "");
    await judge((result?.level as MatchLevel) ?? "silent");
  }, [asrTier, judge, word]);

  const startListening = useCallback(async () => {
    if (!word) return;
    attemptsRef.current += 1;
    setHeard("");
    setVerdict(null);
    setPhase("listening");
    setEmotion("listening");

    if (asrTier === "server") {
      await engineRef.current?.startRecording();
    } else if (asrTier === "browser") {
      const session = new BrowserAsrSession();
      asrRef.current = session;
      session.start();
      // A recogniser that reports audio-capture or not-allowed is dead on
      // arrival. Abandon the attempt now instead of making the child wait out
      // the whole listening window for a verdict that cannot come.
      void session.whenUnusable.then(() => {
        if (asrRef.current !== session) return;
        asrRef.current = null;
        if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
        setAsrTier("none");
        setPhase("waiting");
        setEmotion("idle");
      });
    }

    stopTimerRef.current = window.setTimeout(() => {
      void stopListening();
    }, LISTEN_TIMEOUT_MS);
  }, [asrTier, stopListening, word]);

  /** No recogniser available: the child still practises, the cow just cannot grade. */
  const practiseDone = useCallback(async () => {
    setStars((value) => value + 1);
    setRevealed(true);
    setPhase("reacting");
    setEmotion("happy");
    setCelebrateToken((token) => token + 1);
    await playModel();
    await say(reactionLine("correct"));
    await advance();
  }, [advance, playModel, say]);

  const idle = phase === "waiting" && !speaking;

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1 className={styles.title}>พี่ทุยตุ้ย</h1>
        <p className={styles.subtitle}>เพื่อนร่วมเรียนภาษาจีนที่ขี้ลืมที่สุดในโลก</p>
      </header>

      <div className={styles.stage}>
        <div className={styles.cowColumn}>
          <SpeechBalloon
            text={caption}
            speaking={speaking}
            getLevel={speaking ? mouthLevel : null}
          />
          <div className={styles.cowSlot}>
            {webgl ? (
              <ThuiCow3D
                emotion={emotion}
                getMouthLevel={speaking ? mouthLevel : null}
                celebrateToken={celebrateToken}
                onReady={markCowReady}
              />
            ) : null}
            {!webgl || !cowReady ? (
              <div className={styles.cowPlaceholder}>
                <ThuiCow2D emotion={emotion} getMouthLevel={speaking ? mouthLevel : null} />
              </div>
            ) : null}
          </div>
        </div>

        {stage === "playing" && word ? (
          <div className={styles.card} data-testid="word-card">
            <span className={styles.emoji}>{word.emoji}</span>
            <span className={styles.thai}>{word.thai}</span>
            {revealed ? (
              <>
                <span className={styles.hanzi}>{word.hanzi}</span>
                <span className={styles.pinyin}>{word.pinyin}</span>
              </>
            ) : (
              <span className={styles.hidden}>? ? ?</span>
            )}
          </div>
        ) : null}
      </div>

      {stage === "intro" ? (
        <button className={styles.primary} onClick={start} disabled={busy}>
          {busy ? "ทุยกำลังตื่น…" : "เริ่มเล่นกับพี่ทุย"}
        </button>
      ) : null}

      {stage === "playing" ? (
        <>
          <div className={styles.stars} data-testid="stars">
            {Array.from({ length: WORDS_PER_ROUND }, (_, i) => (
              <span key={i} className={i < stars ? styles.starOn : styles.starOff}>
                ★
              </span>
            ))}
          </div>

          {heard ? (
            <p className={styles.heard} data-testid="heard">
              ทุยได้ยินว่า “{heard}”
              {verdict === "close" ? " — เกือบแล้ว!" : ""}
            </p>
          ) : null}

          <div className={styles.controls}>
            {asrTier === "none" ? (
              <button className={styles.mic} onClick={practiseDone} disabled={!idle}>
                พูดตามแล้ว!
              </button>
            ) : phase === "listening" ? (
              <button className={`${styles.mic} ${styles.micActive}`} onClick={stopListening}>
                <span className={styles.level} style={{ transform: `scaleY(${0.2 + micLevel})` }} />
                พูดเสร็จแล้ว
              </button>
            ) : (
              <button className={styles.mic} onClick={startListening} disabled={!idle}>
                {phase === "judging" ? "ทุยกำลังฟัง…" : "กดแล้วพูดเลย"}
              </button>
            )}

            <button className={styles.secondary} onClick={playModel} disabled={!idle}>
              ฟังเพื่อนจีน
            </button>
          </div>
        </>
      ) : null}

      {stage === "summary" ? (
        <div className={styles.summary}>
          <p className={styles.summaryLine}>
            วันนี้หลานสอนทุยได้ {stars} จาก {round.length} คำ
          </p>
          <button className={styles.primary} onClick={start}>
            เล่นอีกรอบ
          </button>
        </div>
      ) : null}

      <footer className={styles.footer}>
        {asrTier === "server"
          ? "ฟังด้วย iApp Chinese ASR"
          : asrTier === "browser"
            ? "ฟังด้วยตัวรู้จำเสียงของเบราว์เซอร์ (ยังไม่ได้ตั้งค่า IAPP_API_KEY)"
            : "โหมดฝึกพูด — ยังไม่มีตัวรู้จำเสียง"}
      </footer>
    </main>
  );
}
