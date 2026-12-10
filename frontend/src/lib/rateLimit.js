import { ApiError } from "@/lib/apiError";

// Fixed-window limiter held in process memory. It is per PM2 worker, so it
// blunts bursts but is not a distributed quota. shortcut: single process,
// upgrade to Redis when the API runs on more than one instance.
const buckets = new Map();
const MAX_BUCKETS = 20_000;

export function getClientIp(req) {
  return (
    req?.headers?.get?.("x-forwarded-for")?.split(",")[0]?.trim() ||
    req?.headers?.get?.("x-real-ip") ||
    "unknown"
  );
}

export function isRateLimited(key, { max = 10, windowMs = 10_000 } = {}) {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || now - entry.start > windowMs) {
    if (buckets.size > MAX_BUCKETS) {
      for (const [bucketKey, value] of buckets) {
        if (now - value.start > windowMs) buckets.delete(bucketKey);
      }
      if (buckets.size > MAX_BUCKETS) buckets.clear();
    }
    buckets.set(key, { count: 1, start: now });
    return false;
  }

  entry.count += 1;
  return entry.count > max;
}

/** Throws a 429 ApiError when the caller exceeded the window. */
export function rateLimit(req, scope, { max, windowMs, extra = "" } = {}) {
  const key = `${scope}:${getClientIp(req)}${extra ? `:${extra}` : ""}`;
  if (isRateLimited(key, { max, windowMs })) {
    throw new ApiError(
      "Too many requests. Please try again later.",
      429,
      "RATE_LIMITED"
    );
  }
}
