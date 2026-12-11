import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { searchReferencesDetailed } from "@/lib/agency/refs";
import { withUserKeys } from "@/lib/ai/keys";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Live health check: one real query against every active image source, so you can see which ones actually work. */
export async function GET() {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  return withUserKeys(auth.user.id, async () => {
    const { report, items } = await searchReferencesDetailed(["coffee shop interior"], 3, 12);
    return NextResponse.json({ report, sample: items.slice(0, 4).map((i) => ({ source: i.source, thumb: i.thumb })) });
  });
}
