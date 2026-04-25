import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/learn
 * body: { action: "explain" | "quiz", topic, difficulty, skillLevel, recentMistakes? }
 *
 * Reads the Gemini API key from the X-Gemini-Key header (user-supplied via UI settings)
 * or falls back to the GEMINI_API_KEY env var. Gemini is kept stateless — all user
 * state is owned by the client.
 */
export async function POST(req: NextRequest) {
  try {
    // Prefer user-supplied key from header, fall back to server env var
    const apiKey = req.headers.get("X-Gemini-Key")?.trim() || process.env.GEMINI_API_KEY || "";

    if (!apiKey) {
      return NextResponse.json(
        { error: "No Gemini API key found. Click the ⚙ Settings icon on the home page to add your key." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { action, topic, difficulty = 0.3, skillLevel = 30, recentMistakes = [] } = body;

    if (!action || !topic) {
      return NextResponse.json({ error: "Missing required fields: action, topic" }, { status: 400 });
    }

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

      prompt = `You are an expert adaptive tutor. Output ONLY valid JSON, no markdown.
Topic: "${topic}"
User skill: ${skillLevel}/100 | Difficulty: ${difficulty.toFixed(2)} | Depth: ${depth}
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
