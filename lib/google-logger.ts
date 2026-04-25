/**
 * Google Cloud Logging integration for structured logging on Cloud Run.
 * When running on GCP, logs are automatically ingested by Cloud Logging.
 * Locally, falls back to console with the same structured format.
 *
 * Google Service: Google Cloud Logging (Cloud Operations Suite)
 */

import { Logging } from "@google-cloud/logging";

const isProduction = process.env.NODE_ENV === "production";

let cloudLogger: ReturnType<Logging["log"]> | null = null;

try {
  if (isProduction) {
    const logging = new Logging();
    cloudLogger = logging.log("learnify-ai");
  }
} catch {
  // Graceful fallback if not running on GCP
}

type LogSeverity = "INFO" | "WARNING" | "ERROR";

interface LogEntry {
  message: string;
  severity: LogSeverity;
  action?: string;
  topic?: string;
  skillLevel?: number;
  difficulty?: number;
  latencyMs?: number;
  clientIp?: string;
  [key: string]: unknown;
}

/**
 * Write a structured log entry to Google Cloud Logging (production)
 * or console (development).
 */
export async function log(entry: LogEntry): Promise<void> {
  const timestamp = new Date().toISOString();
  const structuredEntry = { ...entry, timestamp, service: "learnify-ai" };

  if (cloudLogger) {
    try {
      const metadata = { severity: entry.severity, resource: { type: "cloud_run_revision" } };
      const logEntry = cloudLogger.entry(metadata, structuredEntry);
      await cloudLogger.write(logEntry);
    } catch {
      // Fallback to console if Cloud Logging write fails
      console.log(JSON.stringify(structuredEntry));
    }
  } else {
    // Local dev — structured JSON to stdout (Cloud Run auto-ingests this)
    console.log(JSON.stringify(structuredEntry));
  }
}

/**
 * Log an API request with latency tracking.
 */
export function logApiRequest(params: {
  action: string;
  topic: string;
  skillLevel: number;
  difficulty: number;
  latencyMs: number;
  clientIp: string;
  success: boolean;
  error?: string;
}): void {
  log({
    message: `API ${params.action} request for "${params.topic}"`,
    severity: params.success ? "INFO" : "ERROR",
    ...params,
  });
}
