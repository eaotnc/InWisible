import { guardPaidRoute, jsonNoStore, requestBodyTooLarge } from "@/app/lib/api-security";
import { wordById } from "@/app/lib/curriculum";
import { matchAnswer } from "@/app/lib/match";

/**
 * Scores the transcript produced by the browser's Mandarin Speech Recognition.
 * Keeping matching on the server gives both the game and tests one source of
 * truth without uploading a child's microphone recording anywhere.
 */
export async function POST(req: Request) {
  const guard = guardPaidRoute(req, "listen", { limit: 20 });
  if (guard) return guard;

  if (requestBodyTooLarge(req, 16_384)) {
    return jsonNoStore(
      { code: "request_too_large", error: "The voice attempt is too large." },
      { status: 413 },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonNoStore(
      { code: "invalid_form", error: "Expected multipart form data." },
      { status: 400 },
    );
  }

  const word = wordById(String(form.get("wordId") ?? ""));
  if (!word) {
    return jsonNoStore({ code: "unknown_word", error: "Unknown word." }, { status: 400 });
  }

  const textValues = form.getAll("text");
  const text = textValues[0];
  if (textValues.length !== 1 || typeof text !== "string") {
    return jsonNoStore(
      { code: "invalid_attempt", error: "Provide one browser transcript." },
      { status: 400 },
    );
  }
  if (Array.from(text).length > 120) {
    return jsonNoStore(
      { code: "text_too_long", error: "Transcript is too long." },
      { status: 413 },
    );
  }

  return jsonNoStore(matchAnswer(text, word));
}
