/**
 * Proves the optional Grok service behaves the way the app assumes before
 * anyone debugs the UI:
 *
 *   npm run spike
 */
import { GATEWAY_CHAT, GROK_MODEL } from "../app/lib/providers";

const GATEWAY_KEY = process.env.AI_GATEWAY_API_KEY ?? process.env.VERCEL_AI_GATEWAY_API_KEY;

function heading(name: string) {
  console.log(`\n=== ${name} ===`);
}

function elapsed(start: number) {
  return `${Math.round(performance.now() - start)}ms`;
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
  console.log(`AI_GATEWAY_API_KEY: ${GATEWAY_KEY ? "set" : "MISSING"}`);
  await checkGrok();
  console.log("");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
