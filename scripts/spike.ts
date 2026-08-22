/**
 * Proves the three keyed services actually behave the way the app assumes,
 * before anyone debugs the UI. Run it the moment the keys land:
 *
 *   npm run spike
 *
 * The Chinese ASR check is the important one: it synthesises a real Mandarin
 * clip, sends it through iApp, and prints the raw envelope so the transcript
 * extraction in `app/lib/providers.ts` can be confirmed rather than guessed.
 */
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { CURRICULUM } from "../app/lib/curriculum";
import { matchAnswer } from "../app/lib/match";
import {
  GATEWAY_CHAT,
  GROK_MODEL,
  IAPP_ASR_ZH,
  IAPP_TTS,
  extractTranscript,
} from "../app/lib/providers";

const IAPP_KEY = process.env.IAPP_API_KEY;
const GATEWAY_KEY = process.env.AI_GATEWAY_API_KEY ?? process.env.VERCEL_AI_GATEWAY_API_KEY;

function heading(name: string) {
  console.log(`\n=== ${name} ===`);
}

function elapsed(start: number) {
  return `${Math.round(performance.now() - start)}ms`;
}

async function sampleClip(hanzi: string): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata("zh-CN-XiaoyiNeural", OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = await tts.toStream(hanzi);
  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

async function checkAsr() {
  heading("iApp Chinese ASR");
  if (!IAPP_KEY) return console.log("skipped — IAPP_API_KEY not set");

  const target = CURRICULUM[1];
  const clip = await sampleClip(target.hanzi);
  console.log(`sample: ${target.hanzi} (${target.pinyin}), ${clip.length}B mp3`);

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(clip)], { type: "audio/mpeg" }), "sample.mp3");

  const start = performance.now();
  const response = await fetch(IAPP_ASR_ZH, {
    method: "POST",
    headers: { apikey: IAPP_KEY },
    body: form,
  });
  console.log(`status ${response.status} in ${elapsed(start)}`);

  const raw = await response.text();
  console.log(`raw body: ${raw.slice(0, 600)}`);

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return console.log("body is not JSON — extractTranscript needs updating");
  }

  const transcript = extractTranscript(parsed);
  console.log(`extracted transcript: ${JSON.stringify(transcript)}`);
  console.log(`match vs ${target.hanzi}: ${JSON.stringify(matchAnswer(transcript, target))}`);
}

async function checkTts() {
  heading("iApp TTS v3 (Kaitom)");
  if (!IAPP_KEY) return console.log("skipped — IAPP_API_KEY not set");

  const start = performance.now();
  const response = await fetch(IAPP_TTS, {
    method: "POST",
    headers: { apikey: IAPP_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text: "หวัดดีหลาน พี่ทุยตุ้ยเองนะ", speed: 0.95 }),
  });
  console.log(`status ${response.status} in ${elapsed(start)}`);
  if (!response.ok) return console.log(await response.text());

  const bytes = (await response.arrayBuffer()).byteLength;
  console.log(`${bytes}B raw pcm ≈ ${(bytes / 48000).toFixed(2)}s of audio`);
}

async function checkGrok() {
  heading("Grok 4.6 via Vercel AI Gateway");
  if (!GATEWAY_KEY) return console.log("skipped — AI_GATEWAY_API_KEY not set");

  const start = performance.now();
  const response = await fetch(GATEWAY_CHAT, {
    method: "POST",
    headers: { Authorization: `Bearer ${GATEWAY_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: GROK_MODEL,
      temperature: 0.7,
      max_tokens: 400,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: 'ตอบเป็น JSON {"say": "ภาษาไทยหนึ่งประโยคสั้น ๆ"} เท่านั้น' },
        { role: "user", content: "เด็กตอบถูก ชมเด็กหน่อย ตอบเป็น JSON" },
      ],
    }),
  });
  console.log(`status ${response.status} in ${elapsed(start)}`);
  const body = await response.text();
  console.log(body.slice(0, 600));
}

async function main() {
  console.log(`IAPP_API_KEY: ${IAPP_KEY ? "set" : "MISSING"}`);
  console.log(`AI_GATEWAY_API_KEY: ${GATEWAY_KEY ? "set" : "MISSING"}`);
  await checkAsr();
  await checkTts();
  await checkGrok();
  console.log("");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
