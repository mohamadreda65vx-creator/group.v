import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runTask } from "@/lib/agency/runner";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(_req: Request, ctx: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await ctx.params;
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const result = await runTask(db, auth.user.id, taskId);
  return NextResponse.json(result);
}
