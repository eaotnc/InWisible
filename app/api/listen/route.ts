import { guardPaidRoute, jsonNoStore, requestBodyTooLarge } from "@/app/lib/api-security";
import { MAX_ASR_AUDIO_BYTES, validateAsrAudio } from "@/app/lib/audio-upload";
import { wordById } from "@/app/lib/curriculum";
import { matchAnswer } from "@/app/lib/match";
import {
  childAudioProcessingApproved,
  iappKey,
} from "@/app/lib/providers";
import {
  transcribeMandarinWav,
  voiceProviderFailure,
} from "@/app/lib/voice-provider";

export const runtime = "nodejs";

/**
 * Judges one spoken attempt. Audio goes to iApp Chinese ASR when a key is
 * configured; otherwise the client has already transcribed with the browser
 * recogniser and sends `text`, so scoring stays in one place either way.
 */
export async function POST(req: Request) {
  const guard = guardPaidRoute(req, "listen", { limit: 20 });
  if (guard) return guard;

  if (requestBodyTooLarge(req, MAX_ASR_AUDIO_BYTES + 200_000)) {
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

  const hasText = form.has("text");
  const hasAudio = form.has("audio");
  if (hasText && hasAudio) {
    return jsonNoStore(
      { code: "ambiguous_attempt", error: "Provide audio or text, not both." },
      { status: 400 },
    );
  }

  if (hasText) {
    const textValues = form.getAll("text");
    const clientText = textValues[0];
    if (textValues.length !== 1 || typeof clientText !== "string") {
      return jsonNoStore(
        { code: "invalid_attempt", error: "Provide one text transcript." },
        { status: 400 },
      );
    }
    if (Array.from(clientText).length > 120) {
      return jsonNoStore(
        { code: "text_too_long", error: "Transcript is too long." },
        { status: 413 },
      );
    }
    return jsonNoStore(matchAnswer(clientText, word));
  }

  if (!hasAudio) {
    return jsonNoStore(
      { code: "missing_attempt", error: "Provide either audio or text." },
      { status: 400 },
    );
  }

  const audioValues = form.getAll("audio");
  const audio = audioValues[0];
  if (audioValues.length !== 1 || !(audio instanceof File)) {
    return jsonNoStore(
      { code: "invalid_attempt", error: "Provide one audio file." },
      { status: 400 },
    );
  }

  const audioValidation = await validateAsrAudio(audio);
  if (!audioValidation.ok) {
    return jsonNoStore(
      { code: audioValidation.code, error: audioValidation.error },
      { status: audioValidation.status },
    );
  }

  const key = iappKey();
  if (!key) {
    return jsonNoStore(
      { code: "asr_not_configured", error: "Server speech recognition is unavailable." },
      { status: 503 },
    );
  }
  if (!childAudioProcessingApproved()) {
    return jsonNoStore(
      {
        code: "child_audio_approval_required",
        error: "Server speech recognition has not passed its child-data review.",
      },
      { status: 503 },
    );
  }

  try {
    const transcript = await transcribeMandarinWav(audio, key);
    return jsonNoStore(matchAnswer(transcript, word));
  } catch (error) {
    const failure = voiceProviderFailure(error, "asr");
    return jsonNoStore(
      { code: failure.code, error: failure.error },
      { status: failure.status },
    );
  }
}
