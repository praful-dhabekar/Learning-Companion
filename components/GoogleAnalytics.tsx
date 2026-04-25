/**
 * Google Analytics 4 integration component.
 * Google Service: Google Analytics (Measurement)
 *
 * Loads the gtag.js script and initializes GA4 tracking.
 * Set NEXT_PUBLIC_GA_MEASUREMENT_ID env var to enable.
 */

"use client";

import Script from "next/script";

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

export default function GoogleAnalytics() {
  if (!GA_ID) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GA_ID}', {
            page_path: window.location.pathname,
            anonymize_ip: true,
          });
        `}
      </Script>
    </>
  );
}

/**
 * Track custom events in Google Analytics.
 * Call from client components to log user interactions.
 */
export function trackEvent(action: string, params?: Record<string, string | number>) {
  if (typeof window !== "undefined" && "gtag" in window) {
    (window as unknown as { gtag: (...args: unknown[]) => void }).gtag("event", action, params);
  }
}
