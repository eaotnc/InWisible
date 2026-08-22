"use client";

import { useEffect, useRef } from "react";
import styles from "./ThuiCow2D.module.css";

export type Emotion = "idle" | "listening" | "thinking" | "happy" | "confused";

type Props = {
  emotion: Emotion;
  /** Polled every frame. Shared between microphone input and cow speech. */
  getMouthLevel: (() => number) | null;
};

const MOUTH_CLOSED = 3;
const MOUTH_OPEN = 26;

/**
 * Nui is meant to look wrong: mismatched eyes, one flopped ear, a snaggletooth
 * and lopsided spots. Kids trust a creature that is worse at this than they are.
 */
export default function ThuiCow2D({ emotion, getMouthLevel }: Props) {
  const mouthRef = useRef<SVGEllipseElement>(null);
  const tongueRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const mouth = mouthRef.current;
    if (!mouth) return;

    if (!getMouthLevel) {
      mouth.setAttribute("ry", String(MOUTH_CLOSED));
      return;
    }

    let frame = 0;
    let smoothed = 0;

    const tick = () => {
      // Heavy smoothing keeps the jaw from strobing on consonants.
      smoothed += (getMouthLevel() - smoothed) * 0.35;
      mouth.setAttribute("ry", (MOUTH_CLOSED + smoothed * (MOUTH_OPEN - MOUTH_CLOSED)).toFixed(1));
      if (tongueRef.current) {
        tongueRef.current.style.opacity = smoothed > 0.35 ? "1" : "0";
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [getMouthLevel]);

  return (
    <svg
      className={`${styles.cow} ${styles[emotion]}`}
      viewBox="0 0 260 240"
      role="img"
      aria-label={`พี่ทุยตุ้ยกำลัง${emotion === "listening" ? "ฟัง" : "อยู่"}`}
    >
      <ellipse cx="130" cy="215" rx="78" ry="12" className={styles.shadow} />

      <g className={styles.bob}>
        <path
          className={styles.hornLeft}
          d="M62 66 C44 44 40 24 52 18 C62 14 70 30 76 52 Z"
        />
        <path
          className={styles.hornRight}
          d="M196 72 C214 58 222 44 214 34 C206 26 194 42 188 60 Z"
        />

        <ellipse className={styles.earLeft} cx="44" cy="112" rx="26" ry="17" />
        <ellipse className={styles.earRight} cx="216" cy="104" rx="21" ry="14" />

        <path
          className={styles.head}
          d="M130 30 C186 30 218 66 220 112 C222 158 190 196 130 198 C72 196 40 160 40 112 C40 66 74 30 130 30 Z"
        />

        <path className={styles.spot} d="M66 74 C86 62 100 76 94 92 C88 108 62 106 60 90 Z" />
        <path className={styles.spot} d="M186 148 C204 142 212 158 200 168 C186 179 172 166 178 154 Z" />
        <path className={styles.spot} d="M158 48 C172 44 178 56 170 62 C160 69 150 58 158 48 Z" />

        <g className={styles.eyes}>
          <ellipse className={styles.eyeWhiteLeft} cx="96" cy="104" rx="29" ry="31" />
          <ellipse className={styles.eyeWhiteRight} cx="168" cy="114" rx="16" ry="15" />
          <circle className={styles.pupilLeft} cx="102" cy="110" r="13" />
          <circle className={styles.pupilRight} cx="164" cy="116" r="6" />
          <circle className={styles.glint} cx="96" cy="102" r="4.5" />
        </g>

        <path className={styles.browLeft} d="M70 66 L124 76" />
        <path className={styles.browRight} d="M152 82 L190 72" />

        <ellipse className={styles.snout} cx="130" cy="160" rx="56" ry="38" />
        <ellipse className={styles.nostrilLeft} cx="110" cy="150" rx="9" ry="12" />
        <ellipse className={styles.nostrilRight} cx="150" cy="153" rx="6" ry="8" />

        <ellipse ref={mouthRef} className={styles.mouth} cx="130" cy="178" rx="27" ry={MOUTH_CLOSED} />
        <path
          ref={tongueRef}
          className={styles.tongue}
          d="M114 182 C122 196 140 196 147 182 Z"
        />
        <path className={styles.toothLeft} d="M117 172 L117 186 L127 186 L127 172 Z" />
        <path className={styles.toothRight} d="M136 173 L136 183 L142 183 L142 173 Z" />

        <circle className={styles.blushLeft} cx="66" cy="146" r="14" />
        <circle className={styles.blushRight} cx="196" cy="132" r="11" />
      </g>
    </svg>
  );
}
