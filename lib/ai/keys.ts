import "server-only";
import { AsyncLocalStorage } from "async_hooks";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/ai/crypto";

export type KeyName = "anthropic" | "openai" | "google" | "fal" | "openrouter" | "unsplash" | "pexels" | "pixabay" | "pinterest";

export const KEY_META: Record<KeyName, { env: string; label: string; help: string; group: "model" | "images" }> = {
  anthropic: { env: "ANTHROPIC_API_KEY", label: "Anthropic (Claude)", help: "https://console.anthropic.com/settings/keys", group: "model" },
  openai: { env: "OPENAI_API_KEY", label: "OpenAI", help: "https://platform.openai.com/api-keys", group: "model" },
  google: { env: "GEMINI_API_KEY", label: "Google Gemini / Veo", help: "https://aistudio.google.com/apikey", group: "model" },
  fal: { env: "FAL_KEY", label: "fal.ai (Flux / Kling)", help: "https://fal.ai/dashboard/keys", group: "model" },
  openrouter: { env: "OPENROUTER_API_KEY", label: "OpenRouter (كل الموديلات بمفتاح واحد)", help: "https://openrouter.ai/keys", group: "model" },
  unsplash: { env: "UNSPLASH_ACCESS_KEY", label: "Unsplash", help: "https://unsplash.com/oauth/applications", group: "images" },
  pexels: { env: "PEXELS_API_KEY", label: "Pexels", help: "https://www.pexels.com/api/", group: "images" },
  pixabay: { env: "PIXABAY_API_KEY", label: "Pixabay", help: "https://pixabay.com/api/docs/", group: "images" },
  pinterest: { env: "PINTEREST_ACCESS_TOKEN", label: "Pinterest (Access Token)", help: "https://developers.pinterest.com/apps/", group: "images" },
};

const store = new AsyncLocalStorage<Partial<Record<KeyName, string>>>();

/** Key saved by this user inside the platform first, then the server env as a fallback. */
export function getKey(name: KeyName): string | undefined {
  return store.getStore()?.[name] || process.env[KEY_META[name].env] || undefined;
}

export async function loadUserKeys(userId: string): Promise<Partial<Record<KeyName, string>>> {
  try {
    const { data } = await createAdminClient().from("provider_keys").select("provider, key_enc").eq("owner_ref", userId);
    const out: Partial<Record<KeyName, string>> = {};
    for (const row of (data ?? []) as { provider: KeyName; key_enc: string }[]) {
      try {
        out[row.provider] = decrypt(row.key_enc);
      } catch {
        /* key encrypted with a different secret — ignore, user must reconnect */
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** Run work with this user's saved keys available to the provider layer. */
export async function withUserKeys<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const keys = await loadUserKeys(userId);
  return store.run(keys, fn);
}
