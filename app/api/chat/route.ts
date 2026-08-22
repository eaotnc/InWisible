import { guardPaidRoute, jsonNoStore, requestBodyTooLarge } from "@/app/lib/api-security";
import { wordById } from "@/app/lib/curriculum";
import type { MatchLevel } from "@/app/lib/match";
import { reactionLine } from "@/app/lib/thuiLines";

export const runtime = "nodejs";

const EMOTION: Record<MatchLevel, string> = {
  correct: "happy",
  close: "thinking",
  miss: "confused",
  silent: "confused",
};

function bankReaction(level: MatchLevel) {
  const line = reactionLine(level);
  return jsonNoStore({
    say: line.text,
    lineId: line.id,
    emotion: EMOTION[level],
    source: "bank",
  });
}

export async function POST(req: Request) {
  const guard = guardPaidRoute(req, "chat", { limit: 30 });
  if (guard) return guard;

  if (requestBodyTooLarge(req, 4_096)) {
    return jsonNoStore(
      { code: "request_too_large", error: "The request is too large." },
      { status: 413 },
    );
  }

  const body = await req.json().catch(() => null);
  const level = String(body?.level ?? "") as MatchLevel;
  if (!(level in EMOTION)) {
    return jsonNoStore({ code: "unknown_level", error: "Unknown level." }, { status: 400 });
  }

  const word = wordById(String(body?.wordId ?? ""));
  if (!word) {
    return jsonNoStore({ code: "unknown_word", error: "Unknown word." }, { status: 400 });
  }

  return bankReaction(level);
}
