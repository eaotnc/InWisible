import { IAPP_TTS, iappKey, stripCjk } from "@/app/lib/providers";
import { wrapPcmAsWav } from "@/app/lib/wav";

export const runtime = "nodejs";

const IAPP_SAMPLE_RATE = 24000;

/** Speaks a Thai line in the Kaitom voice. Callers fall back locally on any failure. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = stripCjk(String(body?.text ?? ""));
  if (!text) return Response.json({ error: "Nothing to say." }, { status: 400 });

  const key = iappKey();
  if (!key) return Response.json({ error: "IAPP_API_KEY is not configured." }, { status: 503 });

  let response: Response;
  try {
    response = await fetch(IAPP_TTS, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, speed: 0.95 }),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    return Response.json({ error: "Speech synthesis timed out." }, { status: 504 });
  }

  if (!response.ok) {
    return Response.json({ error: `Speech synthesis failed (${response.status}).` }, { status: 502 });
  }

  const pcm = new Uint8Array(await response.arrayBuffer());
  if (pcm.byteLength === 0) {
    return Response.json({ error: "Speech synthesis returned no audio." }, { status: 502 });
  }

  return new Response(wrapPcmAsWav(pcm, IAPP_SAMPLE_RATE), {
    headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
  });
}
