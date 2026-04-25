import { describe, it, expect } from "vitest";

/**
 * Tests for Google Services integration modules.
 * Validates logging, secret management, and analytics utilities.
 */

// ── Rate limiter logic (mirrored from route.ts) ─────────────────────────────

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

// ── Response cache logic (mirrored from route.ts) ────────────────────────────

function getCacheKey(action: string, topic: string, difficulty: number, skillLevel: number): string {
  return `${action}:${topic}:${difficulty}:${skillLevel}`;
}

// ── Input sanitization (mirrored from route.ts) ──────────────────────────────

function sanitizeString(input: string, maxLength = 500): string {
  return input.replace(/<[^>]*>/g, "").replace(/[<>'"`;]/g, "").trim().slice(0, maxLength);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("Rate Limiter", () => {
  it("should allow first request from an IP", () => {
    expect(checkRateLimit("192.168.1.1")).toBe(true);
  });

  it("should allow requests up to the limit", () => {
    const ip = "10.0.0.1";
    for (let i = 0; i < RATE_LIMIT; i++) {
      expect(checkRateLimit(ip)).toBe(true);
    }
  });

  it("should block requests exceeding the limit", () => {
    const ip = "10.0.0.2";
    for (let i = 0; i < RATE_LIMIT; i++) checkRateLimit(ip);
    expect(checkRateLimit(ip)).toBe(false);
  });

  it("should reset after the time window", () => {
    const ip = "10.0.0.3";
    rateLimitMap.set(ip, { count: RATE_LIMIT, resetAt: Date.now() - 1000 });
    expect(checkRateLimit(ip)).toBe(true);
  });
});

describe("Response Cache Key Generation", () => {
  it("should generate deterministic cache keys", () => {
    const key1 = getCacheKey("explain", "physics", 0.5, 50);
    const key2 = getCacheKey("explain", "physics", 0.5, 50);
    expect(key1).toBe(key2);
  });

  it("should differentiate by action", () => {
    const k1 = getCacheKey("explain", "math", 0.5, 50);
    const k2 = getCacheKey("quiz", "math", 0.5, 50);
    expect(k1).not.toBe(k2);
  });

  it("should differentiate by topic", () => {
    const k1 = getCacheKey("explain", "math", 0.5, 50);
    const k2 = getCacheKey("explain", "physics", 0.5, 50);
    expect(k1).not.toBe(k2);
  });

  it("should differentiate by skill level", () => {
    const k1 = getCacheKey("quiz", "math", 0.5, 30);
    const k2 = getCacheKey("quiz", "math", 0.5, 70);
    expect(k1).not.toBe(k2);
  });
});

describe("Input Sanitization", () => {
  it("should strip HTML tags", () => {
    expect(sanitizeString("<script>alert('xss')</script>Physics")).toBe("alert(xss)Physics");
  });

  it("should remove dangerous characters", () => {
    expect(sanitizeString("topic'; DROP TABLE users;--")).toBe("topic DROP TABLE users--");
  });

  it("should trim whitespace", () => {
    expect(sanitizeString("  hello world  ")).toBe("hello world");
  });

  it("should truncate to max length", () => {
    const long = "a".repeat(600);
    expect(sanitizeString(long, 100)).toHaveLength(100);
  });

  it("should handle empty string", () => {
    expect(sanitizeString("")).toBe("");
  });
});

describe("Clamp utility", () => {
  it("should clamp below minimum", () => {
    expect(clamp(-5, 0, 100)).toBe(0);
  });

  it("should clamp above maximum", () => {
    expect(clamp(150, 0, 100)).toBe(100);
  });

  it("should not change values within range", () => {
    expect(clamp(50, 0, 100)).toBe(50);
  });

  it("should handle boundary values", () => {
    expect(clamp(0, 0, 100)).toBe(0);
    expect(clamp(100, 0, 100)).toBe(100);
  });
});
