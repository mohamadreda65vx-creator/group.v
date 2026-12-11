import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { runTask } from "@/lib/agency/runner";
import { taskFromRow } from "@/lib/agency/mappers";
import type { Task } from "@/lib/agency/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const DONE = new Set(["delivered", "approved"]);
const MAX_PARALLEL = 4;
const STALE_MS = 12 * 60 * 1000;

/**
 * Background manager. Call it every minute (Vercel Cron, Supabase pg_cron + pg_net, or any uptime pinger) with
 * `Authorization: Bearer $CRON_SECRET`. It hands ready tasks to employees even when nobody has the office open.
 * Composing final PNGs needs a browser (fonts + logo), so designs wait in "needs_compose" until the office is opened.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = createAdminClient();

  // Un-stick tasks whose worker died mid-run (tab closed, function timeout). Video polls are expected to stay "working".
  const staleBefore = new Date(Date.now() - STALE_MS).toISOString();
  await db.from("tasks").update({ status: "queued" }).eq("status", "working").neq("kind", "video").lt("started_at", staleBefore);

  const { data: open } = await db.from("tasks").select("*").in("status", ["queued", "working"]).order("created_at", { ascending: true }).limit(2000);
  const tasks = ((open ?? []) as Record<string, unknown>[]).map((r) => ({ task: taskFromRow(r), owner: String(r.owner_ref) }));
  if (tasks.length === 0) return NextResponse.json({ ran: 0 });

  const projectIds = Array.from(new Set(tasks.map((t) => t.task.projectId)));
  const { data: all } = await db.from("tasks").select("id, status, project_id, agent").in("project_id", projectIds);
  const statusById = new Map(((all ?? []) as { id: string; status: string }[]).map((t) => [t.id, t.status]));
  const busy = new Set(((all ?? []) as { status: string; project_id: string; agent: string }[]).filter((t) => t.status === "working" || t.status === "needs_compose").map((t) => `${t.project_id}:${t.agent}`));

  const picked: { task: Task; owner: string }[] = [];
  for (const { task, owner } of tasks) {
    if (picked.length >= MAX_PARALLEL) break;
    const key = `${task.projectId}:${task.agent}`;
    const polling = task.kind === "video" && task.status === "working" && typeof task.output.operation === "string";
    const ready = task.status === "queued" && task.dependsOn.every((d) => DONE.has(statusById.get(d) ?? "delivered"));
    if (!polling && !ready) continue;
    if (!polling && busy.has(key)) continue;
    busy.add(key);
    picked.push({ task, owner });
  }

  const results = await Promise.allSettled(picked.map(({ task, owner }) => runTask(db, owner, task.id)));
  return NextResponse.json({
    ran: picked.length,
    results: results.map((r, i) => ({ id: picked[i].task.id, kind: picked[i].task.kind, ok: r.status === "fulfilled" ? r.value.status : "error" })),
  });
}
