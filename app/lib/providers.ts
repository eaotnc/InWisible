export const IAPP_BASE = "https://api.iapp.co.th";
export const IAPP_ASR_ZH = `${IAPP_BASE}/v3/store/speech/speech-to-text/base/zh`;
export const IAPP_TTS = `${IAPP_BASE}/v3/store/audio/tts`;

export function iappKey(): string | undefined {
  return process.env.IAPP_API_KEY || undefined;
}

/**
 * Child voice must never leave the app until the operator has reviewed the
 * provider contract, retention settings, consent flow, and applicable law.
 */
export function childAudioProcessingApproved(): boolean {
  return process.env.IAPP_CHILD_AUDIO_PROCESSING_APPROVED === "true";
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
