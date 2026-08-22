export const GATEWAY_CHAT = "https://ai-gateway.vercel.sh/v1/chat/completions";
export const GROK_MODEL = "spacexai/grok-4.6";

export function gatewayKey(): string | undefined {
  return process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_AI_GATEWAY_API_KEY || undefined;
}

/**
 * Reactions are spoken in Thai and must not leak the target Chinese answer.
 * Removing CJK here keeps both the pre-rendered bank and browser TTS on script.
 */
export function stripCjk(text: string): string {
  return text
    .replace(/[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
