import type { Context } from "hono";
import { getConnInfo } from "@hono/node-server/conninfo";
import { ApiError } from "./errors.js";

type Bucket = { count: number; reset: number };

export class RateLimiter {
  private buckets = new Map<string, Bucket>();
  constructor(private limit: number, private windowMs: number) {}

  hit(key: string, now = Date.now()) {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.reset <= now) {
      this.buckets.set(key, { count: 1, reset: now + this.windowMs });
      if (this.buckets.size > 10_000) this.sweep(now);
      return;
    }
    bucket.count += 1;
    if (bucket.count > this.limit) {
      throw new ApiError(429, "rate_limited", `Too many requests. Try again in ${Math.ceil((bucket.reset - now) / 1000)} s.`);
    }
  }

  private sweep(now: number) {
    for (const [key, bucket] of this.buckets) if (bucket.reset <= now) this.buckets.delete(key);
  }
}

export function clientIp(c: Context, trustProxy: boolean) {
  if (trustProxy) {
    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    return "unknown";
  }
}
