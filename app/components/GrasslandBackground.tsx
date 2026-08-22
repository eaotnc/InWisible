"use client";

import styles from "./GrasslandBackground.module.css";

type LizardSpec = {
  id: string;
  tone: "emerald" | "olive" | "sand" | "moss";
  size: number;
  bottom: string;
  duration: number;
  delay: number;
  reverse?: boolean;
  opacity?: number;
};

const LIZARDS: LizardSpec[] = [
  { id: "a", tone: "emerald", size: 96, bottom: "6%", duration: 28, delay: 0 },
  { id: "b", tone: "olive", size: 72, bottom: "11%", duration: 34, delay: -8, reverse: true },
  { id: "c", tone: "sand", size: 58, bottom: "16%", duration: 40, delay: -14 },
  { id: "d", tone: "moss", size: 110, bottom: "3%", duration: 22, delay: -4, reverse: true },
  { id: "e", tone: "emerald", size: 64, bottom: "20%", duration: 46, delay: -20, opacity: 0.85 },
  { id: "f", tone: "olive", size: 84, bottom: "8%", duration: 31, delay: -11 },
  { id: "g", tone: "sand", size: 50, bottom: "24%", duration: 52, delay: -26, reverse: true, opacity: 0.75 },
  { id: "h", tone: "moss", size: 76, bottom: "13%", duration: 37, delay: -17 },
  { id: "i", tone: "emerald", size: 54, bottom: "18%", duration: 44, delay: -30, reverse: true, opacity: 0.8 },
  { id: "j", tone: "olive", size: 90, bottom: "5%", duration: 26, delay: -6 },
  { id: "k", tone: "sand", size: 68, bottom: "22%", duration: 49, delay: -22, opacity: 0.7 },
  { id: "l", tone: "moss", size: 48, bottom: "27%", duration: 56, delay: -35, reverse: true, opacity: 0.65 },
];

function Lizard({ id, tone }: { id: string; tone: LizardSpec["tone"] }) {
  const gradId = `skin-${id}`;
  const bellyId = `belly-${id}`;
  return (
    <svg viewBox="0 0 160 56" className={styles.lizard} data-tone={tone} role="presentation">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop className={styles.skinLight} offset="0%" />
          <stop className={styles.skinMid} offset="45%" />
          <stop className={styles.skinDark} offset="100%" />
        </linearGradient>
        <linearGradient id={bellyId} x1="0" y1="0" x2="0" y2="1">
          <stop className={styles.bellyLight} offset="0%" />
          <stop className={styles.bellyDark} offset="100%" />
        </linearGradient>
      </defs>

      <g className={styles.lizardBody}>
        <g className={`${styles.leg} ${styles.legBack}`}>
          <path d="M54 34 L46 46 L42 48" />
          <path d="M46 46 L44 50 M46 46 L48 50 M46 46 L50 49" className={styles.toes} />
        </g>
        <g className={`${styles.leg} ${styles.legBackAlt}`}>
          <path d="M66 35 L72 47 L76 49" />
          <path d="M72 47 L70 51 M72 47 L74 51 M72 47 L78 50" className={styles.toes} />
        </g>

        <g className={styles.tailGroup}>
          <path
            className={styles.tail}
            d="M8 30 C18 18 28 22 38 28 C46 32 52 30 58 28"
            stroke={`url(#${gradId})`}
          />
          <path className={styles.tailRidge} d="M14 27 C24 20 34 24 44 28" />
        </g>

        <ellipse className={styles.torso} cx="78" cy="28" rx="34" ry="13" fill={`url(#${gradId})`} />
        <ellipse className={styles.belly} cx="80" cy="33" rx="24" ry="7" fill={`url(#${bellyId})`} />
        <path className={styles.dorsal} d="M52 22 C66 16 90 16 104 22" />
        <ellipse className={styles.scale} cx="64" cy="24" rx="5" ry="2.4" />
        <ellipse className={styles.scale} cx="78" cy="22" rx="5.5" ry="2.6" />
        <ellipse className={styles.scale} cx="92" cy="24" rx="5" ry="2.4" />

        <ellipse className={styles.neck} cx="108" cy="26" rx="10" ry="7" fill={`url(#${gradId})`} />
        <path
          className={styles.head}
          d="M112 18 C126 14 142 18 146 26 C142 34 126 36 114 34 C108 30 108 22 112 18 Z"
          fill={`url(#${gradId})`}
        />
        <ellipse className={styles.jaw} cx="132" cy="30" rx="10" ry="4" fill={`url(#${bellyId})`} />
        <ellipse className={styles.eye} cx="134" cy="22" rx="2.4" ry="2.1" />
        <circle className={styles.eyeShine} cx="134.7" cy="21.3" r="0.7" />
        <path className={styles.nostril} d="M144 25 h2" />

        <g className={`${styles.leg} ${styles.legFront}`}>
          <path d="M92 34 L86 46 L82 48" />
          <path d="M86 46 L84 50 M86 46 L88 50 M86 46 L90 49" className={styles.toes} />
        </g>
        <g className={`${styles.leg} ${styles.legFrontAlt}`}>
          <path d="M102 33 L110 45 L114 47" />
          <path d="M110 45 L108 49 M110 45 L112 49 M110 45 L116 48" className={styles.toes} />
        </g>
      </g>
    </svg>
  );
}

/**
 * Full-bleed meadow behind the lesson. Many lizards move through the grass so
 * the field feels alive; the cow stays the focus in the foreground UI.
 */
export default function GrasslandBackground() {
  return (
    <div className={styles.scene} aria-hidden="true">
      <div className={styles.sky} />
      <div className={styles.sun} />
      <div className={styles.cloud} data-cloud="a" />
      <div className={styles.cloud} data-cloud="b" />
      <div className={styles.cloud} data-cloud="c" />

      <svg className={styles.hills} viewBox="0 0 1200 460" preserveAspectRatio="none">
        <defs>
          <linearGradient id="farHill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7aaa4a" />
            <stop offset="100%" stopColor="#5f8f38" />
          </linearGradient>
          <linearGradient id="midHill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6a9e3a" />
            <stop offset="100%" stopColor="#4d7e2c" />
          </linearGradient>
          <linearGradient id="nearGround" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f8a2a" />
            <stop offset="55%" stopColor="#3f6f20" />
            <stop offset="100%" stopColor="#2f5418" />
          </linearGradient>
          <pattern id="grassTexture" width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M2 18 Q4 8 3 0" stroke="#2d5016" strokeWidth="1.1" fill="none" opacity="0.35" />
            <path d="M9 18 Q11 6 10 0" stroke="#3a6820" strokeWidth="1.2" fill="none" opacity="0.4" />
            <path d="M15 18 Q16 9 15 1" stroke="#274812" strokeWidth="1" fill="none" opacity="0.3" />
          </pattern>
        </defs>
        <path
          fill="url(#farHill)"
          d="M0 240 C140 170 250 160 380 200 C510 240 620 150 760 180 C900 210 1020 160 1200 210 L1200 460 L0 460 Z"
        />
        <path
          fill="url(#midHill)"
          d="M0 300 C170 240 300 260 450 285 C600 310 720 235 860 265 C1000 295 1100 255 1200 285 L1200 460 L0 460 Z"
        />
        <path
          fill="url(#nearGround)"
          d="M0 360 C220 325 420 375 620 350 C820 325 1000 365 1200 340 L1200 460 L0 460 Z"
        />
        <rect x="0" y="360" width="1200" height="100" fill="url(#grassTexture)" opacity="0.55" />
      </svg>

      <svg
        className={styles.parkSign}
        viewBox="0 0 220 160"
        role="img"
        aria-label="สวนลุมพินี Lumpini Park"
      >
        <ellipse cx="110" cy="152" rx="48" ry="6" fill="rgb(0 0 0 / 18%)" />
        <rect x="42" y="78" width="12" height="72" rx="2" fill="#6b4a2a" stroke="#3a2814" strokeWidth="2" />
        <rect x="166" y="78" width="12" height="72" rx="2" fill="#6b4a2a" stroke="#3a2814" strokeWidth="2" />
        <rect x="38" y="72" width="20" height="10" rx="2" fill="#8a6236" />
        <rect x="162" y="72" width="20" height="10" rx="2" fill="#8a6236" />
        <rect x="28" y="18" width="164" height="62" rx="8" fill="#1f6b3a" stroke="#143d22" strokeWidth="4" />
        <rect x="36" y="26" width="148" height="46" rx="5" fill="#f4efd8" stroke="#c9b98a" strokeWidth="2" />
        <text
          x="110"
          y="46"
          textAnchor="middle"
          className={styles.signThai}
        >
          สวนลุมพินี
        </text>
        <text
          x="110"
          y="64"
          textAnchor="middle"
          className={styles.signEnglish}
        >
          LUMPINI PARK
        </text>
        <circle cx="48" cy="49" r="5" fill="#c9a227" stroke="#8a6e12" strokeWidth="1.5" />
        <circle cx="172" cy="49" r="5" fill="#c9a227" stroke="#8a6e12" strokeWidth="1.5" />
      </svg>

      <div className={styles.grassField}>
        {Array.from({ length: 64 }, (_, i) => (
          <span
            key={i}
            className={styles.blade}
            style={{
              left: `${((i * 47) % 1000) / 10}%`,
              bottom: `${(i * 13) % 36}px`,
              animationDelay: `${(i % 11) * 0.14}s`,
              height: `${22 + ((i * 19) % 28)}px`,
              width: `${4 + (i % 3)}px`,
              opacity: 0.55 + ((i % 5) * 0.08),
            }}
          />
        ))}
      </div>

      {LIZARDS.map((lizard) => (
        <div
          key={lizard.id}
          className={`${styles.lizardTrack} ${lizard.reverse ? styles.reverse : ""}`}
          style={{
            bottom: lizard.bottom,
            ["--size" as string]: `${lizard.size}px`,
            ["--duration" as string]: `${lizard.duration}s`,
            ["--delay" as string]: `${lizard.delay}s`,
            opacity: lizard.opacity ?? 1,
            zIndex: Math.round(40 - parseFloat(lizard.bottom)),
          }}
        >
          <Lizard id={lizard.id} tone={lizard.tone} />
        </div>
      ))}
    </div>
  );
}
