import { describe, it, expect } from "vitest";

/**
 * Pure logic helpers extracted from learn/page.tsx for testability.
 * These mirror the functions used in the learning engine.
 */

function skillToDifficulty(skill: number): number {
  return Math.max(0.05, Math.min(1.0, Math.round((skill / 100) * 100) / 100));
}

function ema(current: number, next: number, alpha = 0.25): number {
  return (1 - alpha) * current + alpha * next;
}

type UserModel = {
  skillLevel: number;
  accuracy: number;
  round: number;
  totalCorrect: number;
  totalAnswered: number;
  recentMistakes: string[];
};

function updateModel(m: UserModel, correct: number, total: number, wrongs: string[]): UserModel {
  const delta = correct * 5 - (total - correct) * 3;
  return {
    skillLevel: Math.max(0, Math.min(100, m.skillLevel + delta)),
    accuracy: ema(m.accuracy, correct / total),
    round: m.round + 1,
    totalCorrect: m.totalCorrect + correct,
    totalAnswered: m.totalAnswered + total,
    recentMistakes: [...wrongs, ...m.recentMistakes].slice(0, 4),
  };
}

function getSkillLabel(s: number): string {
  if (s < 20) return "Beginner";
  if (s < 45) return "Novice";
  if (s < 65) return "Intermediate";
  if (s < 85) return "Advanced";
  return "Expert";
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("skillToDifficulty", () => {
  it("should return 0.05 for skill level 0", () => {
    expect(skillToDifficulty(0)).toBe(0.05);
  });

  it("should return 1.0 for skill level 100", () => {
    expect(skillToDifficulty(100)).toBe(1.0);
  });

  it("should return 0.5 for skill level 50", () => {
    expect(skillToDifficulty(50)).toBe(0.5);
  });

  it("should clamp negative skill to 0.05", () => {
    expect(skillToDifficulty(-10)).toBe(0.05);
  });

  it("should clamp skill above 100 to 1.0", () => {
    expect(skillToDifficulty(150)).toBe(1.0);
  });
});

describe("ema (exponential moving average)", () => {
  it("should blend current and next values", () => {
    const result = ema(0.8, 1.0, 0.25);
    expect(result).toBeCloseTo(0.85, 2);
  });

  it("should return next when alpha is 1", () => {
    expect(ema(0.5, 0.9, 1.0)).toBeCloseTo(0.9, 2);
  });

  it("should return current when alpha is 0", () => {
    expect(ema(0.5, 0.9, 0.0)).toBeCloseTo(0.5, 2);
  });
});

describe("updateModel", () => {
  const baseModel: UserModel = {
    skillLevel: 50,
    accuracy: 0.5,
    round: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    recentMistakes: [],
  };

  it("should increase skill when all answers are correct", () => {
    const result = updateModel(baseModel, 3, 3, []);
    expect(result.skillLevel).toBe(65); // 50 + (3*5 - 0*3) = 65
    expect(result.round).toBe(1);
    expect(result.totalCorrect).toBe(3);
    expect(result.totalAnswered).toBe(3);
  });

  it("should decrease skill when all answers are wrong", () => {
    const result = updateModel(baseModel, 0, 3, ["a", "b", "c"]);
    expect(result.skillLevel).toBe(41); // 50 + (0 - 3*3) = 41
    expect(result.recentMistakes).toEqual(["a", "b", "c"]);
  });

  it("should clamp skill to 0 minimum", () => {
    const lowModel = { ...baseModel, skillLevel: 5 };
    const result = updateModel(lowModel, 0, 3, []);
    expect(result.skillLevel).toBe(0);
  });

  it("should clamp skill to 100 maximum", () => {
    const highModel = { ...baseModel, skillLevel: 95 };
    const result = updateModel(highModel, 3, 3, []);
    expect(result.skillLevel).toBe(100);
  });

  it("should keep only the last 4 mistakes", () => {
    const modelWithMistakes = { ...baseModel, recentMistakes: ["old1", "old2", "old3"] };
    const result = updateModel(modelWithMistakes, 0, 3, ["new1", "new2", "new3"]);
    expect(result.recentMistakes).toHaveLength(4);
    expect(result.recentMistakes[0]).toBe("new1");
  });
});

describe("getSkillLabel", () => {
  it("should return Beginner for skill < 20", () => {
    expect(getSkillLabel(10)).toBe("Beginner");
  });

  it("should return Novice for skill 20-44", () => {
    expect(getSkillLabel(30)).toBe("Novice");
  });

  it("should return Intermediate for skill 45-64", () => {
    expect(getSkillLabel(55)).toBe("Intermediate");
  });

  it("should return Advanced for skill 65-84", () => {
    expect(getSkillLabel(75)).toBe("Advanced");
  });

  it("should return Expert for skill >= 85", () => {
    expect(getSkillLabel(90)).toBe("Expert");
  });
});
