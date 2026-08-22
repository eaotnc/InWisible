const DEFAULT_WINDOW_MS = 60_000;
const MAX_TRACKED_CLIENTS = 2_000;

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

type RateLimitGlobal = typeof globalThis & {
  __nuiApiRateLimits?: Map<string, RateLimitEntry>;
};

export type RateLimitPolicy = {
  limit: number;
  windowMs?: number;
};

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

const rateLimitGlobal = globalThis as RateLimitGlobal;
const rateLimits = rateLimitGlobal.__nuiApiRateLimits ?? new Map<string, RateLimitEntry>();
rateLimitGlobal.__nuiApiRateLimits = rateLimits;

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
} as const;

export function jsonNoStore(
  data: unknown,
  init: ResponseInit = {},
): Response {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", NO_STORE_HEADERS["Cache-Control"]);
  return Response.json(data, { ...init, headers });
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}

function makeRoom(now: number) {
  if (rateLimits.size < MAX_TRACKED_CLIENTS) return;

  for (const [key, entry] of rateLimits) {
    if (entry.resetAt <= now) rateLimits.delete(key);
  }

  if (rateLimits.size >= MAX_TRACKED_CLIENTS) {
    const oldestKey = rateLimits.keys().next().value as string | undefined;
    if (oldestKey) rateLimits.delete(oldestKey);
  }
}

export function takeRateLimit(
  scope: string,
  request: Request,
  policy: RateLimitPolicy,
  now = Date.now(),
): RateLimitResult {
  const windowMs = policy.windowMs ?? DEFAULT_WINDOW_MS;
  const key = `${scope}:${clientKey(request)}`;
  const existing = rateLimits.get(key);

  if (!existing || existing.resetAt <= now) {
    makeRoom(now);
    rateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= policy.limit,
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1_000)),
  };
}

export function guardPaidRoute(
  request: Request,
  scope: string,
  policy: RateLimitPolicy,
): Response | null {
  if (!isSameOrigin(request)) {
    return jsonNoStore(
      { code: "forbidden", error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const rate = takeRateLimit(scope, request, policy);
  if (rate.allowed) return null;

  return jsonNoStore(
    { code: "rate_limited", error: "Please wait before trying again." },
    { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
  );
}

export function requestBodyTooLarge(request: Request, maxBytes: number): boolean {
  const contentLength = Number(request.headers.get("content-length"));
  return Number.isFinite(contentLength) && contentLength > maxBytes;
}
