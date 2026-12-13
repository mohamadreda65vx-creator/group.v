"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, LayoutGrid, Pause, Play, Plus, Sparkles, TriangleAlert, Users } from "lucide-react";
import { AgentPanel } from "@/components/office/agent-panel";
import { BriefDialog } from "@/components/office/brief-dialog";
import { ComposerStage } from "@/components/office/composer-stage";
import { DeliveryRoom } from "@/components/office/delivery-room";
import { Desk } from "@/components/office/desk";
import dynamic from "next/dynamic";
import { OfficeFloor } from "@/components/office/office-floor";
import { useOffice, useRunner } from "@/components/office/use-office";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { AGENTS } from "@/lib/agency/agents";
import type { AgentId, Brand, Project } from "@/lib/agency/types";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listBrands } from "@/lib/supabase/brands";
import { listProjects } from "@/lib/supabase/projects";

function OfficeInner() {
  const router = useRouter();
  const params = useSearchParams();
  const urlProject = params.get("project");
  const [projects, setProjects] = useState<Project[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [briefOpen, setBriefOpen] = useState(false);
  const [runnerOn, setRunnerOn] = useState(true);
  const [openAgent, setOpenAgent] = useState<AgentId | null>(null);
  const [view, setView] = useState<"3d" | "floor" | "cards">("3d");
  const [models, setModels] = useState<Record<string, string>>({});
  const [ready, setReady] = useState<Record<string, boolean>>({});

  const projectId = urlProject ?? projects[0]?.id ?? null;
  const office = useOffice(projectId);
  const { project, tasks, content, refresh } = office;
  const runner = useRunner(tasks, runnerOn && Boolean(project), refresh);

  const reloadProjects = useCallback(async () => {
    try {
      const [p, b] = await Promise.all([listProjects(), listBrands()]);
      setProjects(p);
      setBrands(b);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "تعذّر التحميل");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) void reloadProjects();
    else setLoaded(true);
  }, [reloadProjects]);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { agents: { id: string; model: string; ready: boolean }[] } | null) => {
        if (!d) return;
        setModels(Object.fromEntries(d.agents.map((a) => [a.id, a.model])));
        setReady(Object.fromEntries(d.agents.map((a) => [a.id, a.ready])));
      })
      .catch(() => undefined);
  }, []);

  const brand = useMemo(() => brands.find((b) => b.id === project?.brandId), [brands, project]);
  const byAgent = useMemo(() => {
    const map = new Map<AgentId, typeof tasks>();
    for (const a of AGENTS) map.set(a.id, []);
    for (const t of tasks) map.get(t.agent)?.push(t);
    return map;
  }, [tasks]);

  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "delivered" || t.status === "approved").length;
  const working = tasks.filter((t) => t.status === "working" || t.status === "needs_compose").length;
  const failed = tasks.filter((t) => t.status === "failed").length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const missingKeys = AGENTS.filter((a) => ready[a.id] === false).map((a) => a.nameAr);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="المكتب"
        title={project ? project.title : "مكتب السوشيال ميديا"}
        description={brand ? `${brand.name} · ${project?.durationDays} يوم · ${project?.platforms.join("، ")}` : "فريقك الكامل في مكان واحد: كل موظف على مكتبه وشغله وتسليمه قدامك."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {projects.length > 1 ? (
              <select
                aria-label="اختار المشروع"
                value={projectId ?? ""}
                onChange={(e) => router.push(`/office?project=${e.target.value}`)}
                className="h-9 rounded-xl border border-line-strong bg-[#141419] px-3 text-xs text-white/80"
              >
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            ) : null}
            {project ? (
              <Button onClick={() => setRunnerOn((v) => !v)} variant={runnerOn ? "outline" : "secondary"} size="md">
                {runnerOn ? <><Pause className="h-4 w-4" /> إيقاف مؤقت</> : <><Play className="h-4 w-4" /> كمّل الشغل</>}
              </Button>
            ) : null}
            <Button variant="primary" size="md" onClick={() => setBriefOpen(true)}><Plus className="h-4 w-4" /> بريف جديد</Button>
          </div>
        }
      />

      {loadError ? <Notice tone="danger" title="مشكلة في التحميل">{loadError} — لو الجداول لسه ما اتعملتش شغّل ملف supabase/migrations/0005_agency_core.sql.</Notice> : null}
      {!isSupabaseConfigured ? <Notice tone="warning" title="Supabase مش متظبط">المكتب ثلاثي الأبعاد ظاهر، لكن تحميل المشاريع والمهام يحتاج NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY.</Notice> : null}
      {missingKeys.length > 0 ? (
        <Notice tone="warning" title="موظفين من غير مفاتيح API">
          {missingKeys.join("، ")} — محتاجين تربط مفتاح الموديل بتاعهم. روح <Link href="/settings" className="underline">الربط والموديلات</Link> وهات المفتاح من المزوّد والصقه هناك.
        </Notice>
      ) : null}

      {loaded && !project ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title="المكتب فاضي — ابدأ بأول بريف"
          description="اختار براند، اكتب البريف وحسابات العميل، والفريق هيبدأ فورًا: بحث بصري، استراتيجية، خطة، تصميمات وفيديوهات ومراجعة."
          action={<div className="flex gap-2"><Button variant="primary" size="md" onClick={() => setBriefOpen(true)}><Plus className="h-4 w-4" /> بريف جديد</Button><ButtonLink href="/brands" size="md">إدارة البراندات</ButtonLink></div>}
        />
      ) : null}

      {!project ? (
        <section aria-label="المكتب ثلاثي الأبعاد" className="office-floor rounded-[28px] border border-line p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white/80">المكتب ثلاثي الأبعاد</h2>
            <span className="text-xs text-white/45">معاينة المكتب — ابدأ ببريف لتشغيل المهام</span>
          </div>
          <Office3D tasks={tasks} models={models} onOpen={setOpenAgent} />
        </section>
      ) : null}

      {project ? (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "التقدّم", value: `${pct}%`, sub: `${done} من ${total} مهمة` },
              { label: "شغّال دلوقتي", value: String(working), sub: runnerOn ? "الفريق شغّال" : "متوقف مؤقتًا" },
              { label: "عناصر المحتوى", value: String(content.length), sub: `${content.filter((c) => c.status === "approved").length} معتمد` },
              { label: "محتاج انتباه", value: String(failed + content.filter((c) => c.status === "needs_changes").length), sub: "فشل أو مراجعة بشرية" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-panel p-4">
                <p className="text-[11px] text-white/45">{s.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-white">{s.value}</p>
                <p className="text-[11px] text-white/35">{s.sub}</p>
              </div>
            ))}
          </div>

          {runner.lastError ? (
            <Notice tone="danger" title="فيه مهمة فشلت">
              <span dir="auto">{runner.lastError}</span> <button className="underline" onClick={runner.clearError}>إخفاء</button>
            </Notice>
          ) : null}

          <section aria-label="أرضية المكتب" className="office-floor rounded-[28px] border border-line p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white/80">فريق الشغل</h2>
              <div className="flex items-center gap-3">
                <div className="flex rounded-xl border border-line p-0.5 text-[11px]" role="tablist" aria-label="طريقة العرض">
                  <button type="button" role="tab" aria-selected={view === "3d"} onClick={() => setView("3d")} className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${view === "3d" ? "bg-brand-500/20 text-brand-100" : "text-white/50"}`}><Users className="h-3.5 w-3.5" /> مكتب 3D</button>
                  <button type="button" role="tab" aria-selected={view === "floor"} onClick={() => setView("floor")} className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${view === "floor" ? "bg-brand-500/20 text-brand-100" : "text-white/50"}`}><LayoutGrid className="h-3.5 w-3.5" /> مسقط 2D</button>
                  <button type="button" role="tab" aria-selected={view === "cards"} onClick={() => setView("cards")} className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${view === "cards" ? "bg-brand-500/20 text-brand-100" : "text-white/50"}`}><LayoutGrid className="h-3.5 w-3.5" /> كروت</button>
                </div>
                <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-1.5 text-xs text-brand-300 hover:text-brand-200"><CalendarDays className="h-4 w-4" /> كالندر المحتوى</Link>
              </div>
            </div>
            {view === "3d" ? (
              <Office3D tasks={tasks} models={models} onOpen={setOpenAgent} onUnsupported={() => setView("floor")} />
            ) : view === "floor" ? (
              <OfficeFloor tasks={tasks} models={models} onOpen={setOpenAgent} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {AGENTS.map((a) => (
                  <Desk key={a.id} agent={a} model={models[a.id] ?? a.defaultModel} tasks={byAgent.get(a.id) ?? []} onOpen={() => setOpenAgent(a.id)} />
                ))}
              </div>
            )}
            {failed > 0 ? <p className="mt-3 flex items-center gap-1.5 text-xs text-rose-300"><TriangleAlert className="h-4 w-4" /> فيه {failed} مهمة فشلت — افتح الموظف وجرّب تاني.</p> : null}
          </section>

          <DeliveryRoom project={project} tasks={tasks} content={content} />

          {openAgent ? (
            <AgentPanel
              agent={AGENTS.find((a) => a.id === openAgent)!}
              model={models[openAgent] ?? AGENTS.find((a) => a.id === openAgent)!.defaultModel}
              tasks={byAgent.get(openAgent) ?? []}
              content={content}
              project={project}
              onClose={() => setOpenAgent(null)}
              onChange={() => void refresh()}
            />
          ) : null}
          <ComposerStage tasks={tasks} content={content} onDone={() => void refresh()} />
        </>
      ) : null}

      <BriefDialog
        open={briefOpen}
        onClose={() => setBriefOpen(false)}
        onCreated={(id) => {
          void reloadProjects();
          router.push(`/office?project=${id}`);
        }}
      />
    </div>
  );
}

const Office3D = dynamic(() => import("@/components/office/office-3d").then((m) => m.Office3D), { ssr: false, loading: () => <div className="grid min-h-[420px] place-items-center rounded-[24px] border border-line text-sm text-white/40">بيحمّل المكتب…</div> });

export function OfficeScreen() {
  return (
    <Suspense fallback={<p className="text-sm text-white/40">جاري فتح المكتب…</p>}>
      <OfficeInner />
    </Suspense>
  );
}
