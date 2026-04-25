/**
 * Google Cloud Secret Manager integration.
 * Securely retrieves the Gemini API key from Google Secret Manager
 * when running on Cloud Run, instead of relying on env vars.
 *
 * Google Service: Google Cloud Secret Manager
 */

import { SecretManagerServiceClient } from "@google-cloud/secret-manager";

let client: SecretManagerServiceClient | null = null;

try {
  client = new SecretManagerServiceClient();
} catch {
  // Graceful fallback — not on GCP or library not available
}

const secretCache = new Map<string, { value: string; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Retrieve a secret from Google Cloud Secret Manager with caching.
 * Falls back to environment variable if Secret Manager is unavailable.
 */
export async function getSecret(secretName: string, envFallback?: string): Promise<string> {
  // Check cache first for efficiency
  const cached = secretCache.get(secretName);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }

  // Attempt Google Cloud Secret Manager
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT;
  if (client && projectId) {
    try {
      const name = `projects/${projectId}/secrets/${secretName}/versions/latest`;
      const [version] = await client.accessSecretVersion({ name });
      const value = version.payload?.data?.toString() || "";
      if (value) {
        secretCache.set(secretName, { value, expiresAt: Date.now() + CACHE_TTL_MS });
        return value;
      }
    } catch {
      // Fall through to env var
    }
  }

  // Fallback to environment variable
  return envFallback || process.env[secretName] || "";
}
