import { NextResponse } from "next/server";
import { decode, encode, hasHiddenMessage } from "@/app/lib/steganography";

type HideRequest = {
  action: "hide";
  cover: string;
  secret: string;
};

type RevealRequest = {
  action: "reveal";
  text: string;
};

type MessageRequest = HideRequest | RevealRequest;

function isMessageRequest(value: unknown): value is MessageRequest {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  switch (candidate.action) {
    case "hide":
      return typeof candidate.cover === "string" && typeof candidate.secret === "string";
    case "reveal":
      return typeof candidate.text === "string";
    default:
      return false;
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!isMessageRequest(body)) {
    return NextResponse.json(
      { error: "Expected { action: 'hide', cover, secret } or { action: 'reveal', text }." },
      { status: 400 },
    );
  }

  switch (body.action) {
    case "hide": {
      if (body.secret.length === 0) {
        return NextResponse.json({ error: "Secret message must not be empty." }, { status: 400 });
      }
      return NextResponse.json({ result: encode(body.cover, body.secret) });
    }
    case "reveal": {
      const found = hasHiddenMessage(body.text);
      return NextResponse.json({ found, secret: found ? decode(body.text) : "" });
    }
    default: {
      const exhaustiveCheck: never = body;
      return NextResponse.json({ error: "Unsupported action." }, { status: 400, statusText: String(exhaustiveCheck) });
    }
  }
}
