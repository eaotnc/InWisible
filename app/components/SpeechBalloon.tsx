"use client";

import { useEffect, useRef } from "react";
import styles from "./SpeechBalloon.module.css";

type Props = {
  text: string;
  speaking: boolean;
  /** Polled every frame while speaking, to drive the mumble. */
  getLevel: (() => number) | null;
};

const GRAWLIX = [..."!@#%&*?~^★◆✦"];
const SHUFFLE_MS = 90;

function mumble(level: number): string {
  const length = 2 + Math.round(level * 6);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += GRAWLIX[Math.floor(Math.random() * GRAWLIX.length)];
  }
  return out;
}

/**
 * The rig has no jaw and no blendshapes, so the cow cannot be seen to speak.
 * This balloon carries that job instead: comic mumble characters churn in time
 * with the audio while the readable line sits underneath.
 */
export default function SpeechBalloon({ text, speaking, getLevel }: Props) {
  const mumbleRef = useRef<HTMLSpanElement>(null);
  const balloonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = mumbleRef.current;
    const balloon = balloonRef.current;
    if (!node || !balloon || !speaking || !getLevel) {
      if (node) node.textContent = "";
      if (balloon) balloon.style.transform = "";
      return;
    }

    let frame = 0;
    let lastShuffle = 0;
    let smoothed = 0;

    const tick = (now: number) => {
      smoothed += (getLevel() - smoothed) * 0.3;
      if (now - lastShuffle > SHUFFLE_MS) {
        node.textContent = mumble(smoothed);
        lastShuffle = now;
      }
      balloon.style.transform = `scale(${(1 + smoothed * 0.045).toFixed(3)})`;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [getLevel, speaking]);

  if (!text) return null;

  return (
    <div ref={balloonRef} className={styles.balloon} data-testid="balloon">
      <span ref={mumbleRef} className={styles.mumble} aria-hidden="true" />
      <p className={styles.text}>{text}</p>
      <span className={styles.tail} aria-hidden="true" />
    </div>
  );
}
