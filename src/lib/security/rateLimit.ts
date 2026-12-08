interface Bucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 60;
const MAX_BUCKETS = 500;
const buckets = new Map<string, Bucket>();

/** Generous per-IP in-memory rate limiter for demo API protection. */
export function checkRateLimit(ip: string, now: number = Date.now()): boolean {
  const existing = buckets.get(ip);
  if (!existing || now >= existing.resetAt) {
    if (buckets.size >= MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) buckets.delete(oldestKey);
    }
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }

  if (existing.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }

  existing.count += 1;
  buckets.delete(ip);
  buckets.set(ip, existing);
  return true;
}

export function resetRateLimitForTests(): void {
  buckets.clear();
}
