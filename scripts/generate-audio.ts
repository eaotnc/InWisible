/**
 * Renders every sound the demo can need into `public/audio/` so the core loop
 * never waits on a network call it does not have to.
 *
 *   npm run gen:audio
 *
 * Mandarin always comes from Microsoft Edge's free voices — no key, and the
 * files are committed so the demo cannot be broken by conference wifi.
 * Thai uses the Kaitom (male) voice when `IAPP_API_KEY` is set and falls back to
 * Edge's male Thai voice (Niwat) so the app is usable before any key exists.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { CURRICULUM } from "../app/lib/curriculum";
import { allPregeneratedLines } from "../app/lib/thuiLines";
import { wrapPcmAsWav } from "../app/lib/wav";

const OUT_ZH = path.join(process.cwd(), "public", "audio", "zh");
const OUT_TH = path.join(process.cwd(), "public", "audio", "th");

const ZH_VOICES = ["zh-CN-YunyangNeural", "zh-CN-YunjianNeural", "zh-CN-YunyeNeural"];
const TH_VOICES = ["th-TH-NiwatNeural", "th-TH-PremwadeeNeural", "th-TH-AcharaNeural"];

async function pickVoice(candidates: string[]): Promise<string> {
  const available = await new MsEdgeTTS().getVoices();
  const names = new Set(available.map((voice) => voice.ShortName));
  const match = candidates.find((name) => names.has(name));
  if (!match) throw new Error(`None of ${candidates.join(", ")} are available from Edge.`);
  return match;
}

async function edgeSynth(voice: string, text: string, format: OUTPUT_FORMAT): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, format);
  const { audioStream } = await tts.toStream(text);
  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

async function main() {
  const zhOnly = process.argv.includes("--zh-only");
  const thOnly = process.argv.includes("--th-only");
  if (!thOnly) await mkdir(OUT_ZH, { recursive: true });
  if (!zhOnly) await mkdir(OUT_TH, { recursive: true });

  if (!thOnly) {
    const zhVoice = await pickVoice(ZH_VOICES);
    console.log(`Mandarin voice: ${zhVoice}`);
    for (const word of CURRICULUM) {
      const audio = await edgeSynth(zhVoice, word.hanzi, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      await writeFile(path.join(OUT_ZH, `${word.id}.mp3`), audio);
      console.log(`  zh/${word.id}.mp3  ${word.hanzi} (${word.pinyin})  ${audio.length}B`);
    }
  }

  if (zhOnly) return;

  // Always bake Thai with Niwat (male). iApp at runtime is a fallback only.
  const thVoice = await pickVoice(TH_VOICES);
  console.log(`Thai voice: ${thVoice}`);

  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
  const lines = only
    ? allPregeneratedLines().filter((line) => line.id === only)
    : allPregeneratedLines();
  if (only && lines.length === 0) throw new Error(`No line with id ${only}`);

  for (const line of lines) {
    const audio = await edgeSynth(thVoice, line.text, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    await writeFile(path.join(OUT_TH, `${line.id}.mp3`), audio);
    console.log(`  th/${line.id}.mp3  ${audio.length}B`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
