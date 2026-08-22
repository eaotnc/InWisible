/**
 * Renders every sound the demo can need into `public/audio/` so the core loop
 * never waits on a network call it does not have to.
 *
 *   npm run gen:audio
 *
 * Mandarin always comes from Microsoft Edge's free voices — no key, and the
 * files are committed so the demo cannot be broken by conference wifi.
 * Thai uses the Kaitom voice when `IAPP_API_KEY` is set and falls back to an
 * Edge Thai voice so the app is usable before any key exists.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { CURRICULUM } from "../app/lib/curriculum";
import { allPregeneratedLines } from "../app/lib/thuiLines";
import { wrapPcmAsWav } from "../app/lib/wav";

const OUT_ZH = path.join(process.cwd(), "public", "audio", "zh");
const OUT_TH = path.join(process.cwd(), "public", "audio", "th");

const ZH_VOICES = ["zh-CN-XiaoshuangNeural", "zh-CN-XiaoyiNeural", "zh-CN-XiaoxiaoNeural"];
const TH_VOICES = ["th-TH-PremwadeeNeural", "th-TH-AcharaNeural", "th-TH-NiwatNeural"];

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

async function iappSynth(key: string, text: string): Promise<Buffer> {
  const response = await fetch("https://api.iapp.co.th/v3/store/audio/tts", {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, speed: 0.95 }),
  });
  if (!response.ok) throw new Error(`iApp TTS returned ${response.status}`);
  const pcm = new Uint8Array(await response.arrayBuffer());
  return Buffer.from(wrapPcmAsWav(pcm, 24000));
}

async function main() {
  await mkdir(OUT_ZH, { recursive: true });
  await mkdir(OUT_TH, { recursive: true });

  const zhVoice = await pickVoice(ZH_VOICES);
  console.log(`Mandarin voice: ${zhVoice}`);
  for (const word of CURRICULUM) {
    const audio = await edgeSynth(zhVoice, word.hanzi, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    await writeFile(path.join(OUT_ZH, `${word.id}.mp3`), audio);
    console.log(`  zh/${word.id}.mp3  ${word.hanzi} (${word.pinyin})  ${audio.length}B`);
  }

  const key = process.env.IAPP_API_KEY;
  const thVoice = key ? null : await pickVoice(TH_VOICES);
  console.log(`Thai voice: ${key ? "iApp Kaitom v3" : `${thVoice} (stand-in, set IAPP_API_KEY for Kaitom)`}`);

  for (const line of allPregeneratedLines()) {
    const audio = key
      ? await iappSynth(key, line.text)
      : await edgeSynth(thVoice!, line.text, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const file = `${line.id}.${key ? "wav" : "mp3"}`;
    await writeFile(path.join(OUT_TH, file), audio);
    console.log(`  th/${file}  ${audio.length}B`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
