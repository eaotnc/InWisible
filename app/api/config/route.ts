import { gatewayKey, iappKey } from "@/app/lib/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lets the client pick its speech tier on load instead of failing mid-conversation. */
export function GET() {
  return Response.json({
    serverAsr: Boolean(iappKey()),
    serverTts: Boolean(iappKey()),
    grok: Boolean(gatewayKey()),
  });
}
