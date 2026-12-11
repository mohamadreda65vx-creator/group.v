import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AGENTS, buildModelChain, envModelFor } from "@/lib/agency/agents";
import { hasKey, parseModel } from "@/lib/ai/providers";
import { configuredSources } from "@/lib/agency/refs";
import { withUserKeys } from "@/lib/ai/keys";

export const runtime = "nodejs";

interface SettingRow {
  agent_id: string;
  model: string;
  fallbacks?: unknown;
  auto_fallback?: boolean;
}

export async function GET() {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  // Works before migration 0007 too (then there are simply no fallbacks yet).
  let rows: SettingRow[] = [];
  let chainsReady = true;
  const full = await db.from("agent_settings").select("agent_id, model, fallbacks, auto_fallback");
  if (!full.error) rows = (full.data ?? []) as unknown as SettingRow[];
  else {
    chainsReady = false;
    const basic = await db.from("agent_settings").select("agent_id, model");
    rows = (basic.data ?? []) as unknown as SettingRow[];
  }
  const byAgent = new Map(rows.map((r) => [r.agent_id, r]));

  return withUserKeys(auth.user.id, async () => {
    const agents = AGENTS.map((a) => {
      const row = byAgent.get(a.id);
      const model = row?.model || envModelFor(a);
      const fallbacks = Array.isArray(row?.fallbacks) ? (row!.fallbacks as string[]) : [];
      const autoFallback = row?.auto_fallback !== false;
      const chain = buildModelChain(a, { model, fallbacks, autoFallback });
      const keyed = chain.filter((m) => {
        try {
          return hasKey(parseModel(m).provider);
        } catch {
          return false;
        }
      });
      return { id: a.id, model, fallbacks, autoFallback, overridden: Boolean(row?.model), ready: keyed.length > 0, activeChain: keyed };
    });
    return NextResponse.json({
      agents,
      chainsReady,
      providers: { anthropic: hasKey("anthropic"), openai: hasKey("openai"), google: hasKey("google"), fal: hasKey("fal"), openrouter: hasKey("openrouter") },
      referenceSources: configuredSources(),
    });
  });
}
