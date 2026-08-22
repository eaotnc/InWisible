import { wordById } from "@/app/lib/curriculum";
import { matchAnswer } from "@/app/lib/match";

/**
 * Scores the transcript produced by the browser's Mandarin Speech Recognition.
 * Keeping matching on the server gives both the game and tests one source of
 * truth without uploading a child's microphone recording anywhere.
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

  const text = form.get("text");
  if (typeof text !== "string") {
    return Response.json({ error: "Expected a browser transcript." }, { status: 400 });
  }

  return Response.json(matchAnswer(text, word));
}
