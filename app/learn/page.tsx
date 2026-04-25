"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen, Brain, CheckCircle2, XCircle, ArrowLeft,
  RotateCcw, ChevronRight, TrendingUp, TrendingDown,
  Lightbulb, Target, Zap,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

type Phase = "loading" | "explain" | "quiz" | "feedback" | "error";

type Explanation = {
  title: string;
  explanation: string;
  keyPoints: string[];
  example: string;
  summary: string;
};

type Question = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

type UserModel = {
  skillLevel: number;
  accuracy: number;
  round: number;
  totalCorrect: number;
  totalAnswered: number;
  recentMistakes: string[];
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function skillToDifficulty(skill: number) {
  return Math.max(0.05, Math.min(1.0, Math.round((skill / 100) * 100) / 100));
}

function ema(current: number, next: number, alpha = 0.25) {
  return (1 - alpha) * current + alpha * next;
}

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

function getSkillLabel(s: number) {
  if (s < 20) return "Beginner";
  if (s < 45) return "Novice";
  if (s < 65) return "Intermediate";
  if (s < 85) return "Advanced";
  return "Expert";
}

// ── API ───────────────────────────────────────────────────────────────────────

const GEMINI_KEY_STORAGE = "lc_gemini_api_key";

async function callApi(body: object): Promise<{ data?: unknown; error?: string }> {
  const key = typeof window !== "undefined" ? localStorage.getItem(GEMINI_KEY_STORAGE) || "" : "";
  const res = await fetch("/api/learn", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "X-Gemini-Key": key } : {}),
    },
    body: JSON.stringify(body),
  });
  return res.json();
}

// ── Loading ───────────────────────────────────────────────────────────────────

function LoadingState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-28 animate-fade-in" role="status">
      <div className="spinner" aria-hidden="true" />
      <p className="text-sm text-white/45">{message}</p>
    </div>
  );
}

// ── Explain ───────────────────────────────────────────────────────────────────

function ExplainView({ data, topic, model, onNext }: {
  data: Explanation; topic: string; model: UserModel; onNext: () => void;
}) {
  return (
    <div className="animate-fade-up flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-violet-500/20 flex items-center justify-center shrink-0">
          <BookOpen size={18} className="text-violet-400" />
        </div>
        <div>
          <p className="text-xs text-white/40 font-medium mb-1">
            Round {model.round + 1} · {getSkillLabel(model.skillLevel)}
          </p>
          <h2 className="text-xl font-bold text-white leading-snug">{data.title}</h2>
          <p className="text-xs text-white/30 mt-0.5">{topic}</p>
        </div>
      </div>

      {/* Key points */}
      <div className="flex flex-wrap gap-2">
        {data.keyPoints.slice(0, 4).map((p) => (
          <span key={p} className="text-xs font-semibold px-3 py-1 rounded-full bg-violet-500/12 border border-violet-500/25 text-violet-300">
            {p.length > 28 ? p.slice(0, 26) + "…" : p}
          </span>
        ))}
      </div>

      {/* Explanation */}
      <div className="bg-white/4 border border-white/8 rounded-2xl p-6 text-white/80 text-sm leading-7 space-y-4">
        {data.explanation.split("\n").filter(Boolean).map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>

      {/* Example */}
      <div className="bg-amber-500/5 border border-amber-500/15 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb size={14} className="text-amber-400" />
          <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Real-World Example</span>
        </div>
        <p className="text-sm text-white/75 leading-relaxed">{data.example}</p>
      </div>

      {/* Summary */}
      <blockquote className="border-l-2 border-fuchsia-500/40 pl-5 text-sm text-white/40 italic leading-relaxed">
        {data.summary}
      </blockquote>

      <button
        id="take-quiz-btn"
        onClick={onNext}
        className="self-start flex items-center gap-2 px-7 py-3 rounded-full text-sm font-bold text-white bg-gradient-to-br from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 shadow-lg shadow-violet-500/25 hover:-translate-y-0.5 active:scale-95 transition-all"
      >
        Take the Quiz <ChevronRight size={15} />
      </button>
    </div>
  );
}

// ── Quiz ──────────────────────────────────────────────────────────────────────

function QuizView({ questions, onSubmit }: {
  questions: Question[];
  onSubmit: (correct: number, wrong: string[]) => void;
}) {
  const [qIndex, setQIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [answers, setAnswers] = useState<Array<{ correct: boolean; wrongLabel?: string }>>([]);
  const startTime = useRef(Date.now());

  useEffect(() => { startTime.current = Date.now(); }, [qIndex]);

  const q = questions[qIndex];
  const isLast = qIndex === questions.length - 1;
  const isCorrect = confirmed && selected === q.correctIndex;

  function handleNext() {
    if (selected === null) return;
    const correct = selected === q.correctIndex;
    const newAnswers = [...answers, { correct, wrongLabel: !correct ? q.options[selected] : undefined }];
    if (isLast) {
      onSubmit(
        newAnswers.filter(a => a.correct).length,
        newAnswers.map(a => a.wrongLabel).filter(Boolean) as string[],
      );
    } else {
      setAnswers(newAnswers);
      setSelected(null);
      setConfirmed(false);
      setQIndex(i => i + 1);
    }
  }

  return (
    <div className="animate-fade-up flex flex-col gap-6">
      {/* Progress bar */}
      <div className="flex items-center gap-2">
        {questions.map((_, i) => (
          <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${
            i < qIndex ? "w-8 bg-violet-500" : i === qIndex ? "w-8 bg-fuchsia-400" : "w-4 bg-white/10"
          }`} />
        ))}
        <span className="text-xs text-white/35 ml-1">{qIndex + 1}/{questions.length}</span>
      </div>

      {/* Question */}
      <div className="bg-white/4 border border-white/8 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Brain size={14} className="text-violet-400" />
          <span className="text-xs font-semibold text-violet-400 uppercase tracking-wider">Question {qIndex + 1}</span>
        </div>
        <p className="text-base font-medium text-white leading-relaxed" id={`q-${q.id}`}>
          {q.question}
        </p>
      </div>

      {/* Options */}
      <div className="flex flex-col gap-3">
        {q.options.map((opt, i) => {
          const isThis = selected === i;
          const isThisCorrect = confirmed && i === q.correctIndex;
          const isThisWrong = confirmed && isThis && !isThisCorrect;

          let cls = "bg-white/3 border-white/8 text-white/75 hover:bg-white/7 hover:border-white/15";
          if (isThis && !confirmed) cls = "bg-violet-500/12 border-violet-500/45 text-violet-200";
          if (isThisCorrect) cls = "bg-emerald-500/12 border-emerald-500/40 text-emerald-300";
          if (isThisWrong)   cls = "bg-rose-500/12 border-rose-500/40 text-rose-300";

          return (
            <button
              key={i}
              id={`option-${i}`}
              type="button"
              onClick={() => !confirmed && setSelected(i)}
              disabled={confirmed}
              className={`w-full flex items-center gap-3 px-5 py-4 rounded-xl border text-sm font-medium text-left transition-all disabled:cursor-default ${cls}`}
            >
              <span className="w-6 h-6 rounded-full border border-white/15 flex items-center justify-center text-xs font-bold text-white/40 shrink-0">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1">{opt}</span>
              {isThisCorrect && <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />}
              {isThisWrong   && <XCircle      size={15} className="shrink-0 text-rose-400"    />}
            </button>
          );
        })}
      </div>

      {/* Explanation after confirm */}
      {confirmed && (
        <div className={`animate-fade-in rounded-xl border p-4 text-sm ${
          isCorrect
            ? "bg-emerald-500/8 border-emerald-500/20 text-emerald-300"
            : "bg-rose-500/8 border-rose-500/20 text-rose-300"
        }`}>
          <p className="font-semibold mb-1">{isCorrect ? "✓ Correct!" : "✗ Incorrect"}</p>
          <p className="text-white/60 text-xs leading-relaxed">{q.explanation}</p>
        </div>
      )}

      {/* CTA */}
      {!confirmed ? (
        <button
          id="confirm-btn"
          onClick={() => selected !== null && setConfirmed(true)}
          disabled={selected === null}
          className="px-8 py-3 rounded-full text-sm font-bold text-white bg-gradient-to-br from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 shadow-lg shadow-violet-500/25 disabled:opacity-40 disabled:pointer-events-none hover:-translate-y-0.5 active:scale-95 transition-all"
        >
          Confirm Answer
        </button>
      ) : (
        <button
          id="next-question-btn"
          onClick={handleNext}
          className="px-8 py-3 rounded-full text-sm font-bold text-white bg-gradient-to-br from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 shadow-lg shadow-violet-500/25 hover:-translate-y-0.5 active:scale-95 transition-all"
        >
          {isLast ? "See Results →" : "Next Question →"}
        </button>
      )}
    </div>
  );
}

// ── Feedback ──────────────────────────────────────────────────────────────────

function FeedbackView({ correct, total, skillBefore, skillAfter, onContinue, onRestart }: {
  correct: number; total: number;
  skillBefore: number; skillAfter: number;
  onContinue: () => void; onRestart: () => void;
}) {
  const pct = Math.round((correct / total) * 100);
  const delta = skillAfter - skillBefore;

  const scoreColor = pct >= 80 ? "text-emerald-400" : pct >= 50 ? "text-amber-400" : "text-rose-400";
  const deltaStyle = delta > 0
    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
    : delta < 0
    ? "bg-rose-500/10 border-rose-500/20 text-rose-400"
    : "bg-white/5 border-white/10 text-white/45";

  return (
    <div className="animate-fade-up flex flex-col gap-5">
      <div className="bg-white/4 border border-white/8 rounded-2xl p-10 text-center flex flex-col items-center gap-4">
        <p className={`text-7xl font-black tabular-nums ${scoreColor}`}>{pct}%</p>
        <p className="text-white/45 text-sm">
          {correct}/{total} correct ·{" "}
          {pct >= 80 ? "Excellent work!" : pct >= 50 ? "Good effort — keep going!" : "Keep practicing!"}
        </p>
        <div className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-semibold ${deltaStyle}`}>
          {delta > 0 ? <TrendingUp size={14} /> : delta < 0 ? <TrendingDown size={14} /> : <Target size={14} />}
          Skill: {skillBefore} → {skillAfter}
          {delta !== 0 && <span className="ml-1">({delta > 0 ? "+" : ""}{delta})</span>}
        </div>
      </div>

      <button id="next-round-btn" onClick={onContinue}
        className="flex items-center justify-center gap-2 px-8 py-3 rounded-full text-sm font-bold text-white bg-gradient-to-br from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 shadow-lg shadow-violet-500/25 hover:-translate-y-0.5 active:scale-95 transition-all">
        <Zap size={14} /> Next Round — Adapted to You
      </button>
      <button id="change-topic-btn" onClick={onRestart}
        className="flex items-center justify-center gap-2 py-3 rounded-full text-sm font-semibold text-white/45 hover:text-white bg-white/5 hover:bg-white/8 transition-all">
        <RotateCcw size={13} /> Change Topic
      </button>
    </div>
  );
}

// ── Stats Sidebar ─────────────────────────────────────────────────────────────

function StatsPanel({ model }: { model: UserModel }) {
  const difficulty = skillToDifficulty(model.skillLevel);
  const segs = Math.ceil(difficulty * 5);
  const segColors = ["bg-emerald-400", "bg-sky-400", "bg-amber-400", "bg-orange-400", "bg-rose-400"];

  return (
    <aside className="flex flex-col gap-3" aria-label="Learning statistics">

      {/* Skill level */}
      <div className="bg-white/4 border border-white/8 rounded-2xl p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Skill Level</p>
          <span className="text-lg font-bold text-white tabular-nums">
            {model.skillLevel}<span className="text-xs text-white/25">/100</span>
          </span>
        </div>
        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-500 to-purple-400 rounded-full transition-all duration-700"
            style={{ width: `${model.skillLevel}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-white/35">
          <span>{getSkillLabel(model.skillLevel)}</span>
          <span>Round {model.round + 1}</span>
        </div>
      </div>

      {/* Difficulty */}
      <div className="bg-white/4 border border-white/8 rounded-2xl p-5 flex flex-col gap-3">
        <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Difficulty</p>
        <div className="flex gap-1.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`h-2.5 flex-1 rounded-sm transition-all duration-500 ${i < segs ? segColors[i] : "bg-white/10"}`} />
          ))}
        </div>
        <p className="text-[10px] text-white/35">{(difficulty * 100).toFixed(0)}% complexity</p>
      </div>

      {/* Stats */}
      <div className="bg-white/4 border border-white/8 rounded-2xl p-5 grid grid-cols-2 gap-2">
        {[
          { label: "Accuracy", value: model.totalAnswered > 0 ? `${Math.round((model.totalCorrect / model.totalAnswered) * 100)}%` : "—" },
          { label: "Answered", value: String(model.totalAnswered) },
          { label: "Correct",  value: String(model.totalCorrect)  },
          { label: "Rounds",   value: String(model.round)         },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white/4 rounded-xl p-3 text-center">
            <p className="text-[9px] text-white/30 uppercase tracking-wider mb-1">{label}</p>
            <p className="text-sm font-bold text-white">{value}</p>
          </div>
        ))}
      </div>
    </aside>
  );
}

// ── Learn Page ────────────────────────────────────────────────────────────────

function LearnPage() {
  const params    = useSearchParams();
  const router    = useRouter();
  const topic     = params.get("topic") || "";
  const goal      = params.get("goal")  || "";
  const initSkill = Number(params.get("skill") || "25");

  const [phase,       setPhase]       = useState<Phase>("loading");
  const [model,       setModel]       = useState<UserModel>({
    skillLevel: initSkill, accuracy: 0.5, round: 0,
    totalCorrect: 0, totalAnswered: 0, recentMistakes: [],
  });
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [questions,   setQuestions]   = useState<Question[]>([]);
  const [lastCorrect, setLastCorrect] = useState(0);
  const [lastTotal,   setLastTotal]   = useState(0);
  const [skillBefore, setSkillBefore] = useState(initSkill);
  const [errorMsg,    setErrorMsg]    = useState("");
  const [loadMsg,     setLoadMsg]     = useState("Generating your personalized explanation…");

  const fetchExplanation = useCallback(async (m: UserModel) => {
    setLoadMsg("Generating your personalized explanation…");
    setPhase("loading");
    const res = await callApi({
      action: "explain", topic, goal,
      difficulty: skillToDifficulty(m.skillLevel),
      skillLevel: m.skillLevel,
      recentMistakes: m.recentMistakes,
    });
    if (res.error) { setErrorMsg(res.error); setPhase("error"); return; }
    setExplanation(res.data as Explanation);
    setPhase("explain");
  }, [topic, goal]);

  const fetchQuiz = useCallback(async (m: UserModel) => {
    setLoadMsg("Building your adaptive quiz…");
    setPhase("loading");
    const res = await callApi({
      action: "quiz", topic,
      difficulty: skillToDifficulty(m.skillLevel),
      skillLevel: m.skillLevel,
      recentMistakes: m.recentMistakes,
    });
    if (res.error) { setErrorMsg(res.error); setPhase("error"); return; }
    setQuestions((res.data as { questions: Question[] }).questions);
    setPhase("quiz");
  }, [topic]);

  useEffect(() => {
    if (!topic) { router.replace("/"); return; }
    fetchExplanation(model);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleQuizSubmit(correct: number, wrongs: string[]) {
    setSkillBefore(model.skillLevel);
    const updated = updateModel(model, correct, questions.length, wrongs);
    setModel(updated);
    setLastCorrect(correct);
    setLastTotal(questions.length);
    setPhase("feedback");
  }

  return (
    <div className="min-h-screen flex flex-col">

      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-white/5 backdrop-blur-xl bg-black/20 px-4 sm:px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <button
            id="home-btn"
            onClick={() => router.push("/")}
            className="flex items-center gap-1.5 text-sm text-white/40 hover:text-white transition-colors"
          >
            <ArrowLeft size={14} /> <span className="hidden sm:inline">Home</span>
          </button>

          <div className="text-center min-w-0">
            <p className="text-[10px] text-white/30 font-medium uppercase tracking-widest">Learning</p>
            <h1 className="text-sm font-semibold text-white truncate max-w-[160px] sm:max-w-xs">{topic}</h1>
          </div>

          <span className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full bg-violet-500/12 border border-violet-500/25 text-violet-300">
            <Zap size={10} /> Skill {model.skillLevel}
          </span>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col lg:flex-row gap-6 items-start">

        {/* Main content */}
        <div className="w-full lg:flex-1 min-w-0">
          {phase === "loading"  && <LoadingState message={loadMsg} />}
          {phase === "explain"  && explanation && (
            <ExplainView data={explanation} topic={topic} model={model} onNext={() => fetchQuiz(model)} />
          )}
          {phase === "quiz"     && questions.length > 0 && (
            <QuizView questions={questions} onSubmit={handleQuizSubmit} />
          )}
          {phase === "feedback" && (
            <FeedbackView
              correct={lastCorrect} total={lastTotal}
              skillBefore={skillBefore} skillAfter={model.skillLevel}
              onContinue={() => fetchExplanation(model)}
              onRestart={() => router.push("/")}
            />
          )}
          {phase === "error" && (
            <div className="animate-fade-up bg-rose-500/8 border border-rose-500/20 rounded-2xl p-8 text-center flex flex-col gap-4" role="alert">
              <p className="text-rose-400 font-semibold">Something went wrong</p>
              <p className="text-sm text-white/45">{errorMsg}</p>
              <button id="retry-btn" onClick={() => fetchExplanation(model)}
                className="self-center flex items-center gap-2 text-sm text-white/45 hover:text-white transition-colors">
                <RotateCcw size={13} /> Retry
              </button>
            </div>
          )}
        </div>

        {/* Sticky sidebar */}
        <div className="w-full lg:w-52 lg:shrink-0 lg:sticky lg:top-20">
          <StatsPanel model={model} />
        </div>
      </div>
    </div>
  );
}

export default function LearnPageWrapper() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="spinner" />
      </div>
    }>
      <LearnPage />
    </Suspense>
  );
}
