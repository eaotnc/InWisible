export const IAPP_BASE = "https://api.iapp.co.th";
export const IAPP_ASR_ZH = `${IAPP_BASE}/v3/store/speech/speech-to-text/base/zh`;

export const OPENAI_CHAT_COMPLETIONS = "https://api.openai.com/v1/chat/completions";
export const OPENAI_VOICE_MODEL = "gpt-audio-1.5";
export const OPENAI_COW_VOICE = "alloy";

export const GATEWAY_CHAT = "https://ai-gateway.vercel.sh/v1/chat/completions";
export const GROK_MODEL = "xai/grok-4.6";

export function iappKey(): string | undefined {
  return process.env.IAPP_API_KEY || undefined;
}

export function openaiKey(): string | undefined {
  return process.env.OPENAI_API_KEY || undefined;
}

/**
 * Child voice must never leave the app until the operator has reviewed the
 * provider contract, retention settings, consent flow, and applicable law.
 */
export function childAudioProcessingApproved(): boolean {
  return process.env.IAPP_CHILD_AUDIO_PROCESSING_APPROVED === "true";
}

export function gatewayKey(): string | undefined {
  return process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_AI_GATEWAY_API_KEY || undefined;
}

/**
 * The cow speaks Thai only. Strip CJK before any line is sent to the voice
 * model so a generated reaction cannot accidentally teach a new Chinese word.
 */
export function stripCjk(text: string): string {
  return text
    .replace(/[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * iApp does not document the ASR response envelope and it has changed between
 * versions, so pull the transcript out of whichever shape comes back rather
 * than betting on one. `npm run spike` prints the raw body for confirmation.
 */
export function extractTranscript(payload: unknown): string {
  const seen = new Set<unknown>();

  const walk = (node: unknown, depth: number): string => {
    if (depth > 6 || node == null || seen.has(node)) return "";
    if (typeof node === "string") return node;
    if (typeof node !== "object") return "";
    seen.add(node);

    if (Array.isArray(node)) {
      return node.map((item) => walk(item, depth + 1)).filter(Boolean).join("");
    }

    const record = node as Record<string, unknown>;
    for (const key of ["text", "transcript", "transcription", "result", "output", "segments", "data"]) {
      if (key in record) {
        const found = walk(record[key], depth + 1);
        if (found) return found;
      }
    }
    return "";
  };

  return walk(payload, 0).trim();
}
