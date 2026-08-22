import { guardPaidRoute, jsonNoStore, requestBodyTooLarge } from "@/app/lib/api-security";
import { openaiKey, stripCjk } from "@/app/lib/providers";
import {
  generateCowVoiceWav,
  voiceProviderFailure,
} from "@/app/lib/voice-provider";

export const runtime = "nodejs";

/** Performs a Thai line with the cow voice model. Callers fall back locally on failure. */
export async function POST(req: Request) {
  const guard = guardPaidRoute(req, "say", { limit: 30 });
  if (guard) return guard;

  if (requestBodyTooLarge(req, 4_096)) {
    return jsonNoStore(
      { code: "request_too_large", error: "The request is too large." },
      { status: 413 },
    );
  }

  const body = await req.json().catch(() => null);
  const text = stripCjk(String(body?.text ?? ""));
  if (!text) {
    return jsonNoStore({ code: "empty_text", error: "Nothing to say." }, { status: 400 });
  }
  if (Array.from(text).length > 240) {
    return jsonNoStore(
      { code: "text_too_long", error: "Speech text is too long." },
      { status: 413 },
    );
  }

  const key = openaiKey();
  if (!key) {
    return jsonNoStore(
      { code: "voice_model_not_configured", error: "Server voice model is unavailable." },
      { status: 503 },
    );
  }

  try {
    const wav = await generateCowVoiceWav(text, key);
    return new Response(Uint8Array.from(wav).buffer, {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    const failure = voiceProviderFailure(error, "voice");
    return jsonNoStore(
      { code: failure.code, error: failure.error },
      { status: failure.status },
    );
  }
}
