"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Settings, Key, X, Eye, EyeOff, CheckCircle2,
  Search, FlaskConical, TrendingUp, Briefcase,
  Code2, PenTool, Landmark, ArrowLeft,
} from "lucide-react";

const GEMINI_KEY_STORAGE = "lc_gemini_api_key";

function getSkillLabel(v: number) {
  if (v < 15) return "Complete Beginner";
  if (v < 35) return "Novice";
  if (v < 60) return "Intermediate";
  if (v < 80) return "Advanced";
  return "Expert";
}

const SUGGESTIONS = [
  { name: "Quantum Physics",    icon: FlaskConical },
  { name: "Digital Marketing",  icon: TrendingUp   },
  { name: "Macroeconomics",     icon: Briefcase    },
  { name: "Python Programming", icon: Code2        },
  { name: "UX Design",          icon: PenTool      },
  { name: "Ancient History",    icon: Landmark     },
];

// ── API Key Modal ─────────────────────────────────────────────────────────────
function ApiKeyModal({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setValue(localStorage.getItem(GEMINI_KEY_STORAGE) || "");
  }, []);

  function handleSave() {
    const t = value.trim();
    if (t) localStorage.setItem(GEMINI_KEY_STORAGE, t);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
    setSaved(true);
    setTimeout(() => { setSaved(false); onClose(); }, 900);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog" aria-modal="true"
    >
      <div className="animate-fade-up w-full max-w-md bg-zinc-900 border border-white/10 rounded-2xl p-7 flex flex-col gap-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/20 flex items-center justify-center">
              <Key size={16} className="text-violet-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Gemini API Key</h2>
              <p className="text-xs text-white/40">Stored locally in your browser</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors p-1">
            <X size={18} />
          </button>
        </div>

        {/* Info */}
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-300/80 leading-relaxed">
          Get a free key at{" "}
          <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer"
            className="underline text-amber-300 hover:text-amber-200">
            aistudio.google.com
          </a>. Your key is never sent anywhere except Google&apos;s API.
        </div>

        {/* Input */}
        <div className="flex flex-col gap-2">
          <label htmlFor="api-key-input" className="text-sm font-medium text-white/60">API Key</label>
          <div className="relative">
            <input
              id="api-key-input"
              type={show ? "text" : "password"}
              className="w-full bg-white/5 border border-white/10 rounded-full py-3 pl-4 pr-12 text-sm text-white placeholder:text-white/25 outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20 transition-all"
              placeholder="AIza…"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="off"
            />
            <button type="button" onClick={() => setShow(s => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors">
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {value && (
            <button onClick={() => { localStorage.removeItem(GEMINI_KEY_STORAGE); setValue(""); }}
              className="self-start text-xs text-rose-400 hover:text-rose-300 transition-colors">
              Clear saved key
            </button>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-full text-sm font-semibold text-white/50 hover:text-white bg-white/5 hover:bg-white/10 transition-all">
            Cancel
          </button>
          <button onClick={handleSave}
            className="flex-1 py-2.5 rounded-full text-sm font-semibold text-white bg-gradient-to-br from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 shadow-lg shadow-violet-500/20 transition-all flex items-center justify-center gap-1.5">
            {saved ? <><CheckCircle2 size={14} /> Saved!</> : "Save Key"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Stepper ───────────────────────────────────────────────────────────────────
const STEP_LABELS = ["Topic", "Goal", "Skill"];

function Stepper({ step }: { step: number }) {
  return (
    <div className="flex items-center mb-14 animate-fade-in" aria-label="Progress steps">
      {STEP_LABELS.map((label, idx) => {
        const s = idx + 1;
        const active = step >= s;
        const isLast = idx === STEP_LABELS.length - 1;
        return (
          <div key={s} className="flex items-center">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                active
                  ? "bg-violet-600 text-white shadow-[0_0_14px_rgba(124,58,237,0.55)]"
                  : "bg-white/8 text-white/30"
              }`}>
                {s}
              </div>
              <span className={`text-xs font-bold tracking-widest uppercase transition-colors duration-300 ${
                active ? "text-violet-400" : "text-white/25"
              }`}>
                {label}
              </span>
            </div>
            {!isLast && (
              <div className={`mx-4 h-px w-10 transition-colors duration-300 ${step > s ? "bg-violet-500/50" : "bg-white/10"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function HomePage() {
  const router = useRouter();
  const [step, setStep]     = useState(1);
  const [topic, setTopic]   = useState("");
  const [goal, setGoal]     = useState("");
  const [skill, setSkill]   = useState(25);
  const [error, setError]   = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [hasKey, setHasKey] = useState(false);

  useEffect(() => {
    setHasKey(!!localStorage.getItem(GEMINI_KEY_STORAGE));
  }, [showSettings]);

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (step === 1) {
      if (!topic.trim()) { setError("Please enter a topic."); return; }
      setError(""); setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else {
      const params = new URLSearchParams({ topic: topic.trim(), goal: goal.trim(), skill: String(skill) });
      router.push(`/learn?${params}`);
    }
  }

  return (
    <>
      {showSettings && <ApiKeyModal onClose={() => setShowSettings(false)} />}

      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-white/5 backdrop-blur-md bg-black/20">
          <span className="text-lg font-bold tracking-tight bg-gradient-to-br from-white to-white/60 bg-clip-text text-transparent">
            Learnify AI
          </span>
          <button
            id="settings-btn"
            onClick={() => setShowSettings(true)}
            className={`flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full border transition-all ${
              hasKey
                ? "border-violet-500/40 bg-violet-500/10 text-violet-300"
                : "border-white/10 bg-white/5 text-white/50 hover:bg-white/8 hover:text-white/80"
            }`}
          >
            <Settings size={14} />
            <span className="hidden sm:inline">{hasKey ? "API Key Set ✓" : "Set API Key"}</span>
          </button>
        </header>

        {/* Main — vertically centered */}
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
          <div className="w-full max-w-2xl flex flex-col items-center">

            <Stepper step={step} />

            {/* Step content — keyed so fade-up re-triggers */}
            <div className="w-full animate-fade-up" key={step}>

              {/* ── Step 1: Topic ── */}
              {step === 1 && (
                <div className="flex flex-col items-center text-center w-full">
                  <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-5 text-white">
                    What do you want to<br className="hidden sm:block" /> master today?
                  </h1>
                  <p className="text-base text-white/45 mb-10 max-w-md leading-relaxed">
                    Enter any subject, skill, or academic topic to begin your personalized AI learning journey.
                  </p>

                  <form onSubmit={handleNext} className="w-full relative mb-10 group">
                    <div className="absolute inset-y-0 left-5 flex items-center pointer-events-none">
                      <Search size={20} className="text-violet-400 group-focus-within:text-violet-300 transition-colors" />
                    </div>
                    <input
                      id="topic-input"
                      type="text"
                      className="w-full bg-white/5 border border-white/10 rounded-full py-4 pl-14 pr-6 text-base text-white placeholder:text-white/25 outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/15 focus:bg-white/7 transition-all"
                      placeholder="e.g., Quantum Mechanics, Digital Marketing…"
                      value={topic}
                      onChange={(e) => { setTopic(e.target.value); setError(""); }}
                      autoFocus
                    />
                    {error && (
                      <p className="absolute -bottom-6 left-0 right-0 text-center text-rose-400 text-xs">{error}</p>
                    )}
                  </form>

                  <p className="text-[10px] font-bold text-white/25 tracking-widest uppercase mb-4">Popular suggestions</p>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {SUGGESTIONS.map(({ name, icon: Icon }) => (
                      <button
                        key={name}
                        id={`suggestion-${name.toLowerCase().replace(/\s+/g, "-")}`}
                        type="button"
                        onClick={() => { setTopic(name); setError(""); setStep(2); }}
                        className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/8 text-sm text-white/55 hover:text-white hover:bg-white/10 hover:border-violet-500/30 transition-all"
                      >
                        <Icon size={13} className="text-violet-400" />
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Step 2: Goal ── */}
              {step === 2 && (
                <div className="flex flex-col items-center text-center w-full">
                  <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-5 text-white">
                    What&apos;s your goal?
                  </h1>
                  <p className="text-base text-white/45 mb-10 max-w-md leading-relaxed">
                    Optional — tell us what you&apos;re trying to achieve so we can tailor the content.
                  </p>
                  <form onSubmit={handleNext} className="w-full">
                    <input
                      id="goal-input"
                      type="text"
                      className="w-full bg-white/5 border border-white/10 rounded-full py-4 px-7 text-base text-white placeholder:text-white/25 outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/15 transition-all"
                      placeholder="e.g., Pass my biology exam, build a startup, just for fun…"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      autoFocus
                    />
                  </form>
                </div>
              )}

              {/* ── Step 3: Skill ── */}
              {step === 3 && (
                <div className="flex flex-col items-center text-center w-full">
                  <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-5 text-white">
                    Your current skill level
                  </h1>
                  <p className="text-base text-white/45 mb-10 max-w-md leading-relaxed">
                    We&apos;ll start matching content to your level and adapt automatically.
                  </p>

                  <div className="w-full bg-white/4 border border-white/8 rounded-2xl p-8 flex flex-col gap-6 backdrop-blur-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-white/70">Skill Level</span>
                      <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-violet-500/15 border border-violet-500/25 text-violet-300">
                        {getSkillLabel(skill)}
                      </span>
                    </div>
                    <input
                      id="skill-slider"
                      type="range"
                      min={0} max={100} step={5}
                      value={skill}
                      onChange={(e) => setSkill(Number(e.target.value))}
                      className="w-full accent-violet-500"
                    />
                    <div className="flex justify-between text-xs text-white/30 font-medium">
                      <span>Beginner</span>
                      <span>Intermediate</span>
                      <span>Expert</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation */}
              <div className={`w-full flex items-center mt-10 ${step === 1 ? "justify-center" : "justify-between"}`}>
                {step > 1 && (
                  <button
                    id="back-btn"
                    onClick={() => setStep(s => s - 1)}
                    className="flex items-center gap-1.5 text-sm font-semibold text-white/40 hover:text-white transition-colors"
                  >
                    <ArrowLeft size={15} /> Back
                  </button>
                )}
                <button
                  id="next-btn"
                  onClick={handleNext}
                  className="px-8 py-3 rounded-full text-sm font-bold text-white bg-gradient-to-br from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:-translate-y-0.5 active:scale-95 transition-all"
                >
                  {step === 1 ? "Continue to Goals →" : step === 2 ? "Continue to Skill →" : "Start Learning ✦"}
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="flex items-center justify-between px-6 py-4 border-t border-white/5 text-xs text-white/30">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-violet-500 animate-pulse" />
            AI ready to personalize your path
          </div>
          <div className="flex gap-4">
            <a href="#" className="hover:text-white transition-colors">Privacy</a>
            <a href="#" className="hover:text-white transition-colors">Terms</a>
          </div>
        </footer>
      </div>
    </>
  );
}
