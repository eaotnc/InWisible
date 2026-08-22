import { jsonNoStore } from "@/app/lib/api-security";
import {
  childAudioProcessingApproved,
  gatewayKey,
  iappKey,
  openaiKey,
} from "@/app/lib/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lets the client pick its speech tier on load instead of failing mid-conversation. */
export function GET() {
  return jsonNoStore({
    serverAsr: Boolean(iappKey()) && childAudioProcessingApproved(),
    serverVoice: Boolean(openaiKey()),
    grok: Boolean(gatewayKey()),
  });
}
