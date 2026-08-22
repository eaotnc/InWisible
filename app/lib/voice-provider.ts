import { IAPP_ASR_ZH, IAPP_TTS, extractTranscript } from "./providers";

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

type VoiceOperation = "asr" | "tts";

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

/** Runtime path: transcribe one short Mandarin pronunciation attempt. */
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

/** Build-time only: render one reviewed Thai cow line into raw PCM. */
export async function synthesizeReviewedThaiPcm(
  text: string,
  apiKey: string,
  fetchImpl: FetchLike = fetch,
): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await fetchImpl(IAPP_TTS, {
      method: "POST",
      headers: { apikey: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text, speed: 0.95 }),
      signal: AbortSignal.timeout(12_000),
    });
  } catch (error) {
    return failedFetch("tts", error);
  }

  if (!response.ok) return failedResponse("tts", response);

  const pcm = new Uint8Array(await response.arrayBuffer());
  if (pcm.byteLength === 0) {
    throw new VoiceProviderError(
      "empty_provider_audio",
      502,
      "TTS provider returned no audio.",
    );
  }

  return pcm;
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
