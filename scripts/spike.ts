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
  OPENAI_CHAT_COMPLETIONS,
  OPENAI_COW_VOICE,
  OPENAI_VOICE_MODEL,
  extractTranscript,
} from "../app/lib/providers";

const IAPP_KEY = process.env.IAPP_API_KEY;
const OPENAI_KEY = process.env.OPENAI_API_KEY;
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

async function checkVoiceModel() {
  heading(`OpenAI native voice model (${OPENAI_VOICE_MODEL})`);
  if (!OPENAI_KEY) return console.log("skipped — OPENAI_API_KEY not set");

  const start = performance.now();
  const response = await fetch(OPENAI_CHAT_COMPLETIONS, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPENAI_VOICE_MODEL,
      modalities: ["text", "audio"],
      audio: { voice: OPENAI_COW_VOICE, format: "wav" },
      store: false,
      messages: [
        {
          role: "developer",
          content: "Speak exactly the user's Thai text with a warm, playful cow character voice.",
        },
        { role: "user", content: "หวัดดีหลาน นุ้ยเองนะ" },
      ],
    }),
  });
  console.log(`status ${response.status} in ${elapsed(start)}`);
  if (!response.ok) return console.log(await response.text());

  const body = (await response.json()) as {
    choices?: Array<{ message?: { audio?: { data?: string; transcript?: string } } }>;
  };
  const audio = body.choices?.[0]?.message?.audio;
  console.log(`transcript: ${JSON.stringify(audio?.transcript ?? "")}`);
  console.log(`audio: ${audio?.data ? Buffer.from(audio.data, "base64").byteLength : 0}B WAV`);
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
  console.log(`OPENAI_API_KEY: ${OPENAI_KEY ? "set" : "MISSING"}`);
  console.log(`AI_GATEWAY_API_KEY: ${GATEWAY_KEY ? "set" : "MISSING"}`);
  await checkAsr();
  await checkVoiceModel();
  await checkGrok();
  console.log("");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
