import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AGENTS, envModelFor } from "@/lib/agency/agents";
import { hasKey, parseModel } from "@/lib/ai/providers";
import { configuredSources } from "@/lib/agency/refs";
import { withUserKeys } from "@/lib/ai/keys";

export const runtime = "nodejs";

export async function GET() {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { data } = await db.from("agent_settings").select("agent_id, model");
  const overrides = Object.fromEntries(((data ?? []) as { agent_id: string; model: string }[]).map((r) => [r.agent_id, r.model]));

  return withUserKeys(auth.user.id, async () => {
    const agents = AGENTS.map((a) => {
      const model = overrides[a.id] || envModelFor(a);
      let ready = false;
      try {
        ready = hasKey(parseModel(model).provider);
      } catch {
        ready = false;
      }
      return { id: a.id, model, overridden: Boolean(overrides[a.id]), ready };
    });
    return NextResponse.json({
      agents,
      providers: { anthropic: hasKey("anthropic"), openai: hasKey("openai"), google: hasKey("google"), fal: hasKey("fal") },
      referenceSources: configuredSources(),
    });
  });
}
