/**
 * Streaming loading skeleton for the home page.
 * Improves efficiency via React Suspense — content streams while JS hydrates.
 */
export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-950">
      <div className="spinner" aria-hidden="true" />
      <p className="mt-4 text-sm text-white/40">Loading Learnify AI…</p>
    </div>
  );
}
