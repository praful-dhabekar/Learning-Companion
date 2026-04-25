import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/learn
 * body: { action: "explain" | "quiz", topic, difficulty, skillLevel, recentMistakes?, goal? }
 *
 * Reads the Gemini API key from the X-Gemini-Key header (user-supplied via UI settings)
 * or falls back to the GEMINI_API_KEY env var. Gemini is kept stateless — all user
 * state is owned by the client.
 *
 * Google Services used:
 * - Google Gemini 2.5 Flash (generative AI for explanations and quizzes)
 * - Google Cloud Run (serverless container hosting)
 * - Google Artifact Registry (container image storage)
 * - Google Cloud Build (CI/CD pipeline)
 */

// ── In-memory rate limiter (per IP, per minute) ──────────────────────────────
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 30; // max requests per window
const RATE_WINDOW_MS = 60_000; // 1 minute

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

// ── Input sanitization ───────────────────────────────────────────────────────
function sanitizeString(input: string, maxLength = 500): string {
  return input
    .replace(/<[^>]*>/g, "") // strip HTML tags
    .replace(/[<>'"`;]/g, "") // remove dangerous characters
    .trim()
    .slice(0, maxLength);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ── Route handler ────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkRateLimit(clientIp)) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a moment and try again." },
        { status: 429 }
      );
    }

    // Prefer user-supplied key from header, fall back to server env var
    const apiKey = req.headers.get("X-Gemini-Key")?.trim() || process.env.GEMINI_API_KEY || "";

    if (!apiKey) {
      return NextResponse.json(
        { error: "No Gemini API key found. Click the ⚙ Settings icon on the home page to add your key." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const action = sanitizeString(body.action || "", 20);
    const topic = sanitizeString(body.topic || "", 200);
    const difficulty = clamp(Number(body.difficulty) || 0.3, 0, 1);
    const skillLevel = clamp(Number(body.skillLevel) || 30, 0, 100);
    const goal = sanitizeString(body.goal || "", 300);
    const recentMistakes: string[] = Array.isArray(body.recentMistakes)
      ? body.recentMistakes.slice(0, 5).map((m: unknown) => sanitizeString(String(m), 100))
      : [];

    if (!action || !topic) {
      return NextResponse.json({ error: "Missing required fields: action, topic" }, { status: 400 });
    }

    // Initialize Google Gemini AI service
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
    });

    let prompt = "";

    if (action === "explain") {
      const depth = difficulty < 0.3 ? "simple, concrete, avoid jargon" : difficulty < 0.6 ? "clear with examples and relevant terms" : "technical, in-depth, include edge cases";
      const mistakesLine = recentMistakes.length > 0 ? `Address these recent misconceptions: ${recentMistakes.slice(0, 3).join("; ")}.` : "";
      const goalLine = goal ? `User's learning goal: ${goal}.` : "";

      prompt = `You are an expert adaptive tutor. Output ONLY valid JSON, no markdown.
Topic: "${topic}"
User skill: ${skillLevel}/100 | Difficulty: ${difficulty.toFixed(2)} | Depth: ${depth}
${goalLine}
${mistakesLine}

Return this exact JSON shape:
{
  "title": "<short engaging section title>",
  "explanation": "<2-3 clear paragraphs explaining the topic>",
  "keyPoints": ["<point 1>", "<point 2>", "<point 3>"],
  "example": "<one concrete real-world example>",
  "summary": "<one-sentence takeaway under 150 chars>"
}`;
    } else if (action === "quiz") {
      const style = difficulty < 0.3 ? "basic recall" : difficulty < 0.6 ? "comprehension and application" : "analysis with tricky distractors";
      prompt = `You are an expert quiz generator. Output ONLY valid JSON, no markdown.
Topic: "${topic}" | Skill: ${skillLevel}/100 | Difficulty: ${difficulty.toFixed(2)} | Style: ${style}

Return this exact JSON shape:
{
  "questions": [
    {
      "id": "q1",
      "question": "<question text>",
      "options": ["<A>", "<B>", "<C>", "<D>"],
      "correctIndex": <0-3>,
      "explanation": "<why the answer is correct>"
    },
    {
      "id": "q2",
      "question": "<question text>",
      "options": ["<A>", "<B>", "<C>", "<D>"],
      "correctIndex": <0-3>,
      "explanation": "<why the answer is correct>"
    },
    {
      "id": "q3",
      "question": "<question text>",
      "options": ["<A>", "<B>", "<C>", "<D>"],
      "correctIndex": <0-3>,
      "explanation": "<why the answer is correct>"
    }
  ]
}`;
    } else {
      return NextResponse.json({ error: "Invalid action. Use 'explain' or 'quiz'." }, { status: 400 });
    }

    const result = await model.generateContent(prompt);
    const raw = result.response.text().trim();

    // Strip markdown fences if Gemini includes them despite responseMimeType setting
    const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ error: "Gemini returned malformed JSON. Please try again." }, { status: 502 });
    }

    return NextResponse.json({ data: parsed });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
