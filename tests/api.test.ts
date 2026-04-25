import { describe, it, expect } from "vitest";

/**
 * API route input validation tests.
 * Validates the contract expected by POST /api/learn.
 */

type RequestBody = {
  action?: string;
  topic?: string;
  difficulty?: number;
  skillLevel?: number;
  recentMistakes?: string[];
};

/** Simulates the validation logic from route.ts */
function validateRequest(body: RequestBody): { valid: boolean; error?: string } {
  if (!body.action || !body.topic) {
    return { valid: false, error: "Missing required fields: action, topic" };
  }
  if (body.action !== "explain" && body.action !== "quiz") {
    return { valid: false, error: "Invalid action. Use 'explain' or 'quiz'." };
  }
  if (body.difficulty !== undefined && (body.difficulty < 0 || body.difficulty > 1)) {
    return { valid: false, error: "Difficulty must be between 0 and 1." };
  }
  if (body.skillLevel !== undefined && (body.skillLevel < 0 || body.skillLevel > 100)) {
    return { valid: false, error: "Skill level must be between 0 and 100." };
  }
  return { valid: true };
}

/** Simulates API key resolution logic */
function resolveApiKey(headerKey?: string, envKey?: string): string {
  return headerKey?.trim() || envKey || "";
}

describe("API Request Validation", () => {
  it("should reject missing action", () => {
    const result = validateRequest({ topic: "Physics" });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Missing required fields");
  });

  it("should reject missing topic", () => {
    const result = validateRequest({ action: "explain" });
    expect(result.valid).toBe(false);
  });

  it("should reject invalid action", () => {
    const result = validateRequest({ action: "delete", topic: "Math" });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Invalid action");
  });

  it("should accept valid explain request", () => {
    const result = validateRequest({ action: "explain", topic: "Physics", difficulty: 0.5 });
    expect(result.valid).toBe(true);
  });

  it("should accept valid quiz request", () => {
    const result = validateRequest({ action: "quiz", topic: "Biology", skillLevel: 60 });
    expect(result.valid).toBe(true);
  });

  it("should reject out-of-range difficulty", () => {
    const result = validateRequest({ action: "explain", topic: "Math", difficulty: 1.5 });
    expect(result.valid).toBe(false);
  });

  it("should reject out-of-range skill level", () => {
    const result = validateRequest({ action: "quiz", topic: "Math", skillLevel: 150 });
    expect(result.valid).toBe(false);
  });
});

describe("API Key Resolution", () => {
  it("should prefer header key over env key", () => {
    expect(resolveApiKey("header-key", "env-key")).toBe("header-key");
  });

  it("should fall back to env key when header is empty", () => {
    expect(resolveApiKey("", "env-key")).toBe("env-key");
  });

  it("should fall back to env key when header is whitespace", () => {
    expect(resolveApiKey("   ", "env-key")).toBe("env-key");
  });

  it("should return empty string when no key available", () => {
    expect(resolveApiKey("", "")).toBe("");
  });

  it("should return empty string when both are undefined", () => {
    expect(resolveApiKey(undefined, undefined)).toBe("");
  });
});
