import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { withUserKeys, getKey } from "@/lib/ai/keys";

export const runtime = "nodejs";

/** Return OpenRouter models that advertise zero prompt and completion cost. */
export async function GET() {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  return withUserKeys(data.user.id, async () => {
    const apiKey = getKey("openrouter");
    if (!apiKey) return NextResponse.json({ error: "اربط مفتاح OpenRouter الأول." }, { status: 400 });
    try {
      const response = await fetch("https://openrouter.ai/api/v1/models", {
        headers: { authorization: `Bearer ${apiKey}` },
        next: { revalidate: 3600 },
      });
      if (!response.ok) return NextResponse.json({ error: `OpenRouter ردّ برمز ${response.status}.` }, { status: 502 });
      const payload = await response.json() as { data?: { id?: string; name?: string; pricing?: { prompt?: string; completion?: string }; architecture?: { modality?: string } }[] };
      const models = (payload.data ?? [])
        .filter((m) => m.id && Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0)
        .map((m) => ({ id: `openrouter:${m.id}`, name: m.name || m.id || "", modality: m.architecture?.modality || "unknown" }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return NextResponse.json({ models });
    } catch {
      return NextResponse.json({ error: "تعذّر تحميل موديلات OpenRouter المجانية." }, { status: 502 });
    }
  });
}
