"use client";

import { useState } from "react";
import { VoiceButtons, VoiceToolbar, type VoiceLang } from "../components/VoiceControls";
import styles from "./page.module.css";

type Mode = "hide" | "reveal";

export default function SpeechPage() {
  const [mode, setMode] = useState<Mode>("hide");

  const [cover, setCover] = useState("Thanks for the update, talk soon!");
  const [secret, setSecret] = useState("meet me at noon");
  const [hidden, setHidden] = useState("");

  const [revealInput, setRevealInput] = useState("");
  const [revealed, setRevealed] = useState<string | null>(null);
  const [revealFound, setRevealFound] = useState<boolean | null>(null);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-US");

  async function handleHide() {
    setError("");
    setBusy(true);
    setCopied(false);
    try {
      const res = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "hide", cover, secret }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Request failed.");
      }
      setHidden(data.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReveal() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reveal", text: revealInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Request failed.");
      }
      setRevealFound(data.found);
      setRevealed(data.secret);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function copyHidden() {
    await navigator.clipboard.writeText(hidden);
    setCopied(true);
  }

  function useHiddenForReveal() {
    setMode("reveal");
    setRevealInput(hidden);
    setRevealed(null);
    setRevealFound(null);
  }

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1 className={styles.title}>
          In<span className={styles.accent}>Wisible</span>
        </h1>
        <p className={styles.tagline}>
          Hide a secret message inside ordinary-looking text using invisible
          characters — then reveal it again.
        </p>
      </header>

      <VoiceToolbar lang={voiceLang} onLangChange={setVoiceLang} />

      <div className={styles.tabs} role="tablist">
        <button
          role="tab"
          aria-selected={mode === "hide"}
          className={`${styles.tab} ${mode === "hide" ? styles.tabActive : ""}`}
          onClick={() => setMode("hide")}
        >
          Hide
        </button>
        <button
          role="tab"
          aria-selected={mode === "reveal"}
          className={`${styles.tab} ${mode === "reveal" ? styles.tabActive : ""}`}
          onClick={() => setMode("reveal")}
        >
          Reveal
        </button>
      </div>

      {mode === "hide" ? (
        <section className={styles.panel}>
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="cover" className={styles.label}>
                Cover text (what people see)
              </label>
              <VoiceButtons
                value={cover}
                lang={voiceLang}
                onChange={setCover}
                listenLabel="Dictate cover text"
                speakLabel="Speak cover text"
              />
            </div>
            <textarea
              id="cover"
              className={styles.input}
              rows={3}
              value={cover}
              onChange={(e) => setCover(e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="secret" className={styles.label}>
                Secret message (what stays hidden)
              </label>
              <VoiceButtons
                value={secret}
                lang={voiceLang}
                onChange={setSecret}
                listenLabel="Dictate secret"
                speakLabel="Speak secret"
              />
            </div>
            <input
              id="secret"
              className={styles.input}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
          </div>
          <button className={styles.primary} onClick={handleHide} disabled={busy}>
            {busy ? "Hiding…" : "Hide message"}
          </button>

          {hidden ? (
            <div className={styles.result} data-testid="hide-result">
              <div className={styles.resultHeader}>
                <span>Output (looks identical, secret embedded)</span>
                <span className={styles.badge}>{hidden.length} chars</span>
              </div>
              <output className={styles.output}>{hidden}</output>
              <div className={styles.resultActions}>
                <button className={styles.secondary} onClick={copyHidden}>
                  {copied ? "Copied!" : "Copy"}
                </button>
                <button className={styles.secondary} onClick={useHiddenForReveal}>
                  Try revealing it
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : (
        <section className={styles.panel}>
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="reveal" className={styles.label}>
                Paste text that may contain a hidden message
              </label>
              <VoiceButtons
                value={revealInput}
                lang={voiceLang}
                onChange={setRevealInput}
                listenLabel="Dictate pasted text"
                speakLabel="Speak pasted text"
              />
            </div>
            <textarea
              id="reveal"
              className={styles.input}
              rows={4}
              value={revealInput}
              onChange={(e) => setRevealInput(e.target.value)}
            />
          </div>
          <button className={styles.primary} onClick={handleReveal} disabled={busy}>
            {busy ? "Revealing…" : "Reveal message"}
          </button>

          {revealed !== null ? (
            <div className={styles.result} data-testid="reveal-result">
              {revealFound ? (
                <>
                  <div className={styles.resultHeader}>
                    <span>Hidden message found</span>
                    <VoiceButtons
                      value={revealed}
                      lang={voiceLang}
                      speakLabel="Speak hidden message"
                    />
                  </div>
                  <output className={styles.revealed}>{revealed}</output>
                </>
              ) : (
                <p className={styles.empty}>No hidden message detected.</p>
              )}
            </div>
          ) : null}
        </section>
      )}

      {error ? <p className={styles.error}>{error}</p> : null}

      <footer className={styles.footer}>
        Runs entirely on a Next.js API route. No data leaves the server.
      </footer>
    </main>
  );
}
