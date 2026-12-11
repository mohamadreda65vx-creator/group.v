import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { refreshProjectStatus } from "@/lib/agency/runner";

export const runtime = "nodejs";

/** The browser composes each slide (brand fonts + logo + AI photo) and uploads the PNGs; this marks the work delivered. */
export async function POST(request: Request, ctx: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await ctx.params;
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const { urls } = (await request.json()) as { urls: string[] };
  if (!Array.isArray(urls) || urls.length === 0) return NextResponse.json({ error: "urls required" }, { status: 400 });

  const { data: task } = await db.from("tasks").select("id, content_id, project_id, status").eq("id", taskId).single();
  const t = task as { content_id: string | null; project_id: string; status: string } | null;
  if (!t?.content_id) return NextResponse.json({ error: "Task not found." }, { status: 404 });
  if (t.status !== "needs_compose") return NextResponse.json({ error: "Task is not waiting for composition." }, { status: 409 });

  await db.from("content_items").update({ image_urls: urls }).eq("id", t.content_id);
  await db.from("tasks").update({ status: "delivered", finished_at: new Date().toISOString() }).eq("id", taskId);
  await refreshProjectStatus(db, t.project_id);
  return NextResponse.json({ ok: true });
}
