import {
  IAPP_ASR_ZH,
  OPENAI_CHAT_COMPLETIONS,
  OPENAI_COW_VOICE,
  OPENAI_VOICE_MODEL,
  extractTranscript,
} from "./providers";

type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

export type VoiceProviderErrorCode =
  | "rate_limited"
  | "provider_timeout"
  | "provider_unavailable"
  | "invalid_provider_response"
  | "empty_provider_audio";

export class VoiceProviderError extends Error {
  readonly code: VoiceProviderErrorCode;
  readonly status: number;

  constructor(code: VoiceProviderErrorCode, status: number, message: string) {
    super(message);
    this.name = "VoiceProviderError";
    this.code = code;
    this.status = status;
  }
}

type VoiceOperation = "asr" | "voice";

function failedResponse(operation: VoiceOperation, response: Response): never {
  if (response.status === 429) {
    throw new VoiceProviderError(
      "rate_limited",
      429,
      `${operation.toUpperCase()} is temporarily rate limited.`,
    );
  }

  throw new VoiceProviderError(
    "provider_unavailable",
    502,
    `${operation.toUpperCase()} provider rejected the request.`,
  );
}

function failedFetch(operation: VoiceOperation, error: unknown): never {
  const timedOut =
    error instanceof DOMException &&
    (error.name === "TimeoutError" || error.name === "AbortError");

  throw new VoiceProviderError(
    timedOut ? "provider_timeout" : "provider_unavailable",
    timedOut ? 504 : 502,
    timedOut
      ? `${operation.toUpperCase()} provider timed out.`
      : `${operation.toUpperCase()} provider could not be reached.`,
  );
}

export async function transcribeMandarinWav(
  audio: File,
  apiKey: string,
  fetchImpl: FetchLike = fetch,
): Promise<string> {
  const upstream = new FormData();
  upstream.append("file", audio, "answer.wav");
  upstream.append("chunk_size", "20");

  let response: Response;
  try {
    response = await fetchImpl(IAPP_ASR_ZH, {
      method: "POST",
      headers: { apikey: apiKey },
      body: upstream,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    return failedFetch("asr", error);
  }

  if (!response.ok) return failedResponse("asr", response);

  const payload: unknown = await response.json().catch(() => null);
  if (payload === null) {
    throw new VoiceProviderError(
      "invalid_provider_response",
      502,
      "ASR provider returned invalid JSON.",
    );
  }

  return extractTranscript(payload);
}

function comparableSpeech(text: string): string {
  return text
    .normalize("NFKC")
    .toLocaleLowerCase("th")
    .replace(/[\s.,!?…:;()\[\]{}'"“”‘’\-]/gu, "");
}

function decodeWav(data: string): Uint8Array {
  if (!data || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    throw new VoiceProviderError(
      "invalid_provider_response",
      502,
      "Voice model returned invalid audio data.",
    );
  }

  const wav = Uint8Array.from(Buffer.from(data, "base64"));
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...wav.subarray(start, start + length));
  if (wav.byteLength < 44 || ascii(0, 4) !== "RIFF" || ascii(8, 4) !== "WAVE") {
    throw new VoiceProviderError(
      "invalid_provider_response",
      502,
      "Voice model returned invalid WAV audio.",
    );
  }
  return wav;
}

/** Uses a native audio model to perform the cow character and return WAV audio. */
export async function generateCowVoiceWav(
  text: string,
  apiKey: string,
  fetchImpl: FetchLike = fetch,
): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await fetchImpl(OPENAI_CHAT_COMPLETIONS, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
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
            content:
              "You are Nui, a warm playful cow speaking to a child in Thai. Speak exactly the user's Thai text, with friendly emotion. Do not add, remove, translate, or answer anything.",
          },
          { role: "user", content: text },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    return failedFetch("voice", error);
  }

  if (!response.ok) return failedResponse("voice", response);

  const payload: unknown = await response.json().catch(() => null);
  const audio = (
    payload as {
      choices?: Array<{ message?: { audio?: { data?: unknown; transcript?: unknown } } }>;
    } | null
  )?.choices?.[0]?.message?.audio;

  if (!audio || typeof audio.data !== "string" || typeof audio.transcript !== "string") {
    throw new VoiceProviderError(
      "invalid_provider_response",
      502,
      "Voice model returned an invalid response.",
    );
  }

  if (!audio.data) {
    throw new VoiceProviderError(
      "empty_provider_audio",
      502,
      "Voice model returned no audio.",
    );
  }

  if (comparableSpeech(audio.transcript) !== comparableSpeech(text)) {
    throw new VoiceProviderError(
      "invalid_provider_response",
      502,
      "Voice model changed the approved line.",
    );
  }

  return decodeWav(audio.data);
}

export function voiceProviderFailure(
  error: unknown,
  operation: VoiceOperation,
): { code: VoiceProviderErrorCode; error: string; status: number } {
  if (error instanceof VoiceProviderError) {
    return { code: error.code, error: error.message, status: error.status };
  }

  return {
    code: "provider_unavailable",
    error: `${operation.toUpperCase()} provider could not finish the request.`,
    status: 502,
  };
}
