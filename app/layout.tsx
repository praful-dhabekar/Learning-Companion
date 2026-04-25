import type { Metadata } from "next";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import "./globals.css";

export const metadata: Metadata = {
  title: "Learnify AI — Adaptive AI Tutor",
  description:
    "Learnify AI is an adaptive AI-powered learning assistant using Gemini. Get personalized explanations and quizzes that evolve with your skill level.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="bg-zinc-950">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,300;0,14..32,400;0,14..32,500;0,14..32,600;0,14..32,700;0,14..32,800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-zinc-950 text-slate-100 font-[Inter,system-ui,sans-serif] antialiased min-h-screen"
      >
        {/* Google Analytics 4 — Google Service integration */}
        <GoogleAnalytics />
        <div className="bg-mesh" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
