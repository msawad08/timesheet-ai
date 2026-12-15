/**
 * Fixed-window, in-memory rate limiter keyed by user ID. Each process keeps its
 * own counters, so limits are per instance. That is enough to stop one client
 * from running up model costs; use a shared store if the worker is scaled out.
 */
export interface RateLimiter {
  /** Returns true and counts the request if the key is under its limit. */
  allow(key: string, now?: number): boolean;
}

export function createRateLimiter(maxRequests: number, windowMs: number): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();

  return {
    allow(key: string, now: number = Date.now()): boolean {
      const current = windows.get(key);
      if (!current || now - current.start >= windowMs) {
        windows.set(key, { start: now, count: 1 });
        return true;
      }
      if (current.count >= maxRequests) {
        return false;
      }
      current.count += 1;
      return true;
    },
  };
}
