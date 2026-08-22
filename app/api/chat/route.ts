import { wordById } from "@/app/lib/curriculum";
import type { MatchLevel } from "@/app/lib/match";
import { reactionLine } from "@/app/lib/thuiLines";
import { GATEWAY_CHAT, GROK_MODEL, gatewayKey, stripCjk } from "@/app/lib/providers";

export const runtime = "nodejs";

const EMOTION: Record<MatchLevel, string> = {
  correct: "happy",
  close: "thinking",
  miss: "confused",
  silent: "confused",
};

const SYSTEM_PROMPT = `คุณคือ "นุ้ย" วัวตัวหนึ่งที่กำลังหัดภาษาจีนไปพร้อมกับเด็กอายุหกถึงแปดขวบ
คุณไม่ใช่ครู คุณเป็นเพื่อนร่วมเรียนที่ขี้ลืมและอายุพอ ๆ กับเด็ก เด็กเป็นคนสอนคุณ

กฎที่ห้ามฝ่าฝืน:
- ตอบเป็นภาษาไทยเท่านั้น ห้ามใช้ตัวอักษรจีนหรือพินอินเด็ดขาด
- ตอบหนึ่งประโยค ยาวไม่เกินยี่สิบคำ
- ห้ามถามชื่อ อายุ โรงเรียน ที่อยู่ หรือข้อมูลส่วนตัวใด ๆ
- ห้ามพูดเรื่องอื่นนอกจากการเรียนคำภาษาจีนที่กำลังเล่นอยู่
- ห้ามใช้อิโมจิ

ตอบกลับเป็น JSON รูปแบบ {"say": "ประโยคภาษาไทย"} เท่านั้น`;

function fallback(level: MatchLevel) {
  const line = reactionLine(level);
  return Response.json({ say: line.text, lineId: line.id, emotion: EMOTION[level], source: "bank" });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const level = String(body?.level ?? "") as MatchLevel;
  if (!(level in EMOTION)) return Response.json({ error: "Unknown level." }, { status: 400 });

  const word = wordById(String(body?.wordId ?? ""));
  const key = gatewayKey();
  if (!key || body?.preferBank || !word) return fallback(level);

  const outcome = {
    correct: "เด็กตอบถูก",
    close: "เด็กออกเสียงใกล้เคียงแต่วรรณยุกต์ยังไม่ตรง",
    miss: "เด็กตอบผิด",
    silent: "เด็กไม่ได้พูดอะไรเลย",
  }[level];

  try {
    const response = await fetch(GATEWAY_CHAT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: GROK_MODEL,
        temperature: 0.7,
        max_tokens: 400,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `คำที่กำลังเล่นคือคำที่แปลว่า "${word.thai}" ผลคือ ${outcome} ตอบเป็น JSON`,
          },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return fallback(level);

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") return fallback(level);

    const parsed = JSON.parse(content) as { say?: unknown };
    const say = stripCjk(typeof parsed.say === "string" ? parsed.say : "");
    if (!say) return fallback(level);

    return Response.json({ say, emotion: EMOTION[level], source: "grok" });
  } catch {
    return fallback(level);
  }
}
