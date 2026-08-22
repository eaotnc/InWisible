/**
 * Renders every sound the demo can need into `public/audio/` so the core loop
 * never waits on a network call it does not have to.
 *
 *   npm run gen:audio
 *   npm run gen:audio -- --missing-only
 *   npm run gen:audio -- --limit 15
 *
 * Mandarin always comes from Microsoft Edge's free voices — no key, and the
 * files are committed so the demo cannot be broken by conference wifi.
 * Thai uses the Kaitom (male) voice when `IAPP_API_KEY` is set and falls back to
 * Edge's male Thai voice (Niwat) so the app is usable before any key exists.
 */
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { CURRICULUM } from "../app/lib/curriculum";
import { allPregeneratedLines } from "../app/lib/thuiLines";
import { synthesizeReviewedThaiPcm } from "../app/lib/voice-provider";
import { wrapPcmAsWav } from "../app/lib/wav";

const OUT_ZH = path.join(process.cwd(), "public", "audio", "zh");
const OUT_TH = path.join(process.cwd(), "public", "audio", "th");
const MISSING_ONLY = process.argv.includes("--missing-only");

function readLimit(): number | undefined {
  const index = process.argv.indexOf("--limit");
  if (index === -1) return undefined;
  const value = Number(process.argv[index + 1]);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error("--limit must be followed by a positive integer.");
  }
  return value;
}

const LIMIT = readLimit();

const ZH_VOICES = ["zh-CN-YunxiNeural", "zh-CN-YunyangNeural", "zh-CN-YunjianNeural"];
const TH_VOICES = ["th-TH-NiwatNeural", "th-TH-PremwadeeNeural", "th-TH-AcharaNeural"];

async function pickVoice(candidates: string[]): Promise<string> {
  const available = await new MsEdgeTTS().getVoices();
  const names = new Set(available.map((voice) => voice.ShortName));
  const match = candidates.find((name) => names.has(name));
  if (!match) throw new Error(`None of ${candidates.join(", ")} are available from Edge.`);
  return match;
}

async function edgeSynth(voice: string, text: string, format: OUTPUT_FORMAT): Promise<Buffer> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, format);
      const { audioStream } = await tts.toStream(text);
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) chunks.push(chunk as Buffer);
      return Buffer.concat(chunks);
    } catch (error) {
      lastError = error;
      console.warn(`  synthesis attempt ${attempt}/3 failed; retrying`);
    }
  }
  throw lastError;
}

async function alreadyGenerated(file: string): Promise<boolean> {
  if (!MISSING_ONLY) return false;
  return access(file).then(
    () => true,
    () => false,
  );
}

async function main() {
  await mkdir(OUT_ZH, { recursive: true });
  await mkdir(OUT_TH, { recursive: true });

  const words = LIMIT ? CURRICULUM.slice(0, LIMIT) : CURRICULUM;
  const selectedWordIds = new Set(words.map((word) => word.id));

  const zhVoice = await pickVoice(ZH_VOICES);
  console.log(`Mandarin voice: ${zhVoice}`);
  for (const word of words) {
    const file = path.join(OUT_ZH, `${word.id}.mp3`);
    if (await alreadyGenerated(file)) continue;
    const audio = await edgeSynth(zhVoice, word.hanzi, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    await writeFile(file, audio);
    console.log(`  zh/${word.id}.mp3  ${word.hanzi} (${word.pinyin})  ${audio.length}B`);
  }

  const key = process.env.IAPP_API_KEY;
  const thVoice = key ? null : await pickVoice(TH_VOICES);
  console.log(`Thai voice: ${key ? "iApp Kaitom v3 (male)" : `${thVoice} (male stand-in)`}`);

  const lines = allPregeneratedLines().filter(
    (line) => !line.id.startsWith("ask-") || selectedWordIds.has(line.id.slice(4)),
  );
  for (const line of lines) {
    const file = `${line.id}.${key ? "wav" : "mp3"}`;
    const output = path.join(OUT_TH, file);
    if (await alreadyGenerated(output)) continue;
    const audio = key
      ? Buffer.from(wrapPcmAsWav(await synthesizeReviewedThaiPcm(line.text, key), 24_000))
      : await edgeSynth(thVoice!, line.text, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    await writeFile(output, audio);
    console.log(`  th/${file}  ${audio.length}B`);
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
