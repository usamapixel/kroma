import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { RepositoryError } from "@/lib/repositories/types";

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey: string | null = null;

export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

/**
 * Validates public-only Supabase configuration.
 * NEVER reads privileged/server secret keys. Rejects accidentally supplied
 * secret keys immediately before any network call can occur.
 */
export function getSupabasePublicConfig(): SupabasePublicConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

  if (!url) {
    throw new RepositoryError(
      "CONFIG_ERROR",
      "supabase",
      "initClient",
      "Missing NEXT_PUBLIC_SUPABASE_URL environment variable for Supabase mode."
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new RepositoryError(
      "CONFIG_ERROR",
      "supabase",
      "initClient",
      "NEXT_PUBLIC_SUPABASE_URL must be a valid HTTP or HTTPS URL."
    );
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new RepositoryError(
      "CONFIG_ERROR",
      "supabase",
      "initClient",
      "NEXT_PUBLIC_SUPABASE_URL must use the http:// or https:// protocol."
    );
  }

  if (!publishableKey) {
    throw new RepositoryError(
      "CONFIG_ERROR",
      "supabase",
      "initClient",
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY environment variable for Supabase mode."
    );
  }

  const lowerKey = publishableKey.toLowerCase();
  if (lowerKey.startsWith("sb_secret_") || lowerKey.includes("service_role")) {
    throw new RepositoryError(
      "CONFIG_ERROR",
      "supabase",
      "initClient",
      "Refusing to initialize public client with a secret or privileged key. Use only the public publishable key."
    );
  }

  return { url, publishableKey };
}

/**
 * Returns a stateless public Supabase client configured for server-side reads
 * with zero session persistence, so all queries execute under the `anon` role
 * with Stage 1 RLS and least-privilege grants enforced.
 */
export function getSupabasePublicClient(): SupabaseClient {
  const { url, publishableKey } = getSupabasePublicConfig();
  const configKey = `${url}::${publishableKey.slice(0, 12)}`;

  if (cachedClient && cachedConfigKey === configKey) {
    return cachedClient;
  }

  cachedClient = createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedConfigKey = configKey;
  return cachedClient;
}
