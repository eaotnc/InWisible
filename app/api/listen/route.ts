import { wordById } from "@/app/lib/curriculum";
import { matchAnswer } from "@/app/lib/match";
import { IAPP_ASR_ZH, extractTranscript, iappKey } from "@/app/lib/providers";

export const runtime = "nodejs";

/**
 * Judges one spoken attempt. Audio goes to iApp Chinese ASR when a key is
 * configured; otherwise the client has already transcribed with the browser
 * recogniser and sends `text`, so scoring stays in one place either way.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const word = wordById(String(form.get("wordId") ?? ""));
  if (!word) return Response.json({ error: "Unknown word." }, { status: 400 });

  const clientText = form.get("text");
  if (typeof clientText === "string") {
    return Response.json(matchAnswer(clientText, word));
  }

  const audio = form.get("audio");
  if (!(audio instanceof File)) {
    return Response.json({ error: "Provide either audio or text." }, { status: 400 });
  }

  const key = iappKey();
  if (!key) {
    return Response.json({ error: "IAPP_API_KEY is not configured." }, { status: 503 });
  }

  const upstream = new FormData();
  upstream.append("file", audio, "answer.wav");
  upstream.append("chunk_size", "20");

  let response: Response;
  try {
    response = await fetch(IAPP_ASR_ZH, {
      method: "POST",
      headers: { apikey: key },
      body: upstream,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return Response.json({ error: "Speech recognition timed out." }, { status: 504 });
  }

  if (!response.ok) {
    return Response.json(
      { error: `Speech recognition failed (${response.status}).` },
      { status: 502 },
    );
  }

  const payload = await response.json().catch(() => null);
  return Response.json(matchAnswer(extractTranscript(payload), word));
}
