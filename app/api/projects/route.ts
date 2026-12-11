import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

interface Body {
  brandId: string;
  title: string;
  brief: string;
  goals?: string;
  durationDays?: number;
  startDate?: string;
  platforms?: string[];
  accounts?: { platform: string; handle: string; url: string }[];
  options?: { videosPerWeek?: number; postsPerWeek?: number; storiesPerWeek?: number; referenceImageUrls?: string[] };
}

export async function POST(request: Request) {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = (await request.json()) as Body;
  if (!body.brandId || !body.title?.trim() || !body.brief?.trim()) {
    return NextResponse.json({ error: "brandId, title and brief are required." }, { status: 400 });
  }

  const duration = Math.min(120, Math.max(1, Number(body.durationDays) || 30));
  const { data: project, error } = await db
    .from("projects")
    .insert({
      owner_ref: auth.user.id,
      brand_id: body.brandId,
      title: body.title.trim(),
      brief: body.brief.trim(),
      goals: body.goals ?? "",
      duration_days: duration,
      start_date: body.startDate || new Date().toISOString().slice(0, 10),
      platforms: body.platforms?.length ? body.platforms : ["instagram", "facebook"],
      accounts: body.accounts ?? [],
      options: {
        videosPerWeek: body.options?.videosPerWeek ?? 2,
        postsPerWeek: body.options?.postsPerWeek ?? 4,
        storiesPerWeek: body.options?.storiesPerWeek ?? 3,
        referenceImageUrls: body.options?.referenceImageUrls ?? [],
      },
      status: "running",
    })
    .select("*")
    .single();
  if (error || !project) return NextResponse.json({ error: error?.message ?? "Could not create project." }, { status: 400 });

  const projectId = (project as { id: string }).id;
  const research = randomUUID();
  const strategy = randomUUID();
  const designSystem = randomUUID();
  const plan = randomUUID();
  const mk = (id: string, agent: string, kind: string, title: string, deps: string[], input: object = {}) => ({
    id, owner_ref: auth.user!.id, project_id: projectId, agent, kind, title, depends_on: deps, input,
  });

  const { error: terr } = await db.from("tasks").insert([
    mk(research, "researcher", "research", "بحث بصري وتحليل السوق", []),
    mk(strategy, "strategist", "strategy", "كتابة الاستراتيجية", [research]),
    mk(randomUUID(), "reviewer", "strategy_review", "مراجعة الاستراتيجية", [strategy]),
    mk(designSystem, "art_director", "design_system", "نظام التصميم الخاص بالبراند", [strategy]),
    mk(plan, "strategist", "plan", `خطة ${duration} يوم`, [strategy, designSystem], { designSystemTaskId: designSystem }),
  ]);
  if (terr) return NextResponse.json({ error: terr.message }, { status: 400 });

  return NextResponse.json({ id: projectId });
}
