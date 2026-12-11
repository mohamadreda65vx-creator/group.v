"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RotateCcw, X } from "lucide-react";
import { AgentAvatar } from "@/components/office/avatar";
import { KIND_AR, STATUS_AR, STATUS_VARIANT } from "@/components/office/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { AgentProfile, ContentItem, Project, Task, VisualDna } from "@/lib/agency/types";

interface Props {
  agent: AgentProfile;
  model: string;
  tasks: Task[];
  content: ContentItem[];
  project: Project;
  onClose: () => void;
  onChange: () => void;
}

export function AgentPanel({ agent, model, tasks, content, project, onClose, onChange }: Props) {
  const [refs, setRefs] = useState<{ thumb_url: string; source: string; credit: string }[]>([]);
  const [filter, setFilter] = useState<"all" | "queued" | "delivered" | "failed">("all");

  useEffect(() => {
    if (agent.id !== "researcher") return;
    void getSupabaseClient()
      .from("visual_references")
      .select("thumb_url, source, credit")
      .eq("project_id", project.id)
      .limit(24)
      .then(({ data }) => setRefs((data ?? []) as typeof refs));
  }, [agent.id, project.id]);

  const shown = tasks.filter((t) =>
    filter === "all" ? true : filter === "queued" ? t.status === "queued" || t.status === "working" || t.status === "needs_compose" : filter === "delivered" ? t.status === "delivered" || t.status === "approved" : t.status === "failed",
  );
  const dna = project.visualDna as VisualDna;

  async function retry(id: string) {
    await getSupabaseClient().from("tasks").update({ status: "queued", error: null }).eq("id", id);
    onChange();
  }

  return (
    <div className="fixed inset-0 z-[70] flex" role="dialog" aria-modal="true" aria-label={`${agent.nameAr} — ${agent.roleAr}`}>
      <button type="button" className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm" aria-label="إغلاق" onClick={onClose} />
      <aside className="relative ms-auto flex h-full w-full max-w-[520px] flex-col border-s border-line bg-[#0E0E12] shadow-2xl animate-slide-up">
        <header className="flex items-start gap-3 border-b border-line p-5">
          <div className="rounded-2xl border border-line bg-white/[0.03] p-1"><AgentAvatar look={agent.look} size={64} /></div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-white">{agent.nameAr} <span className="text-sm font-normal text-white/45">· {agent.roleAr}</span></h2>
            <p className="mt-0.5 font-mono text-[11px] text-white/40" dir="ltr">{model}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{agent.skills.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-lg p-1.5 text-white/50 hover:bg-white/[0.06] hover:text-white"><X className="h-5 w-5" /></button>
        </header>

        <div className="flex gap-1.5 border-b border-line px-5 py-3">
          {([["all", "الكل"], ["queued", "شغّال/منتظر"], ["delivered", "اتسلّم"], ["failed", "فشل"]] as const).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-lg px-2.5 py-1 text-[11px] ${filter === k ? "bg-brand-500/20 text-brand-100" : "text-white/50 hover:bg-white/[0.05]"}`}>{label}</button>
          ))}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {agent.id === "researcher" && (refs.length > 0 || dna.summary) ? (
            <div className="rounded-2xl border border-line bg-white/[0.02] p-3">
              {dna.summary ? <p className="mb-2 text-[12px] leading-6 text-white/70">{dna.summary}</p> : null}
              {dna.palette?.length ? <div className="mb-2 flex gap-1.5">{dna.palette.map((c) => <span key={c} title={c} className="h-6 w-6 rounded-md border border-white/10" style={{ background: c }} />)}</div> : null}
              {refs.length > 0 ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {refs.map((r, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={r.thumb_url} alt={r.credit} title={`${r.source} · ${r.credit}`} className="aspect-[3/4] w-full rounded-md object-cover" loading="lazy" />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {shown.length === 0 ? <p className="py-10 text-center text-sm text-white/40">مفيش مهام هنا.</p> : null}

          {shown.map((t) => {
            const item = t.contentId ? content.find((c) => c.id === t.contentId) : undefined;
            return (
              <article key={t.id} className="rounded-2xl border border-line bg-white/[0.025] p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-medium leading-5 text-white/90">{t.title}</p>
                  <Badge variant={STATUS_VARIANT[t.status]} dot>{STATUS_AR[t.status]}</Badge>
                </div>
                <p className="mt-1 text-[10.5px] text-white/35">{KIND_AR[t.kind]}{t.attempts > 1 ? ` · محاولة ${t.attempts}` : ""}</p>

                {item && t.kind === "copy" && item.caption ? <p className="mt-2 line-clamp-4 whitespace-pre-line text-[12px] leading-6 text-white/65">{item.caption}</p> : null}
                {item && (t.kind === "design" || t.kind === "review") && item.imageUrls.length ? (
                  <div className="mt-2 flex gap-1.5 overflow-x-auto">
                    {item.imageUrls.map((u) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={u} src={u} alt="" className="h-28 w-auto rounded-lg border border-white/10" loading="lazy" />
                    ))}
                  </div>
                ) : null}
                {t.kind === "review" && t.output.score !== undefined ? (
                  <p className="mt-2 text-[12px] text-white/65">النتيجة: <b className="text-white">{String(t.output.score)}</b>/100 {Array.isArray(t.output.issues) && t.output.issues.length ? `— ${(t.output.issues as string[]).slice(0, 2).join("، ")}` : ""}</p>
                ) : null}
                {t.kind === "strategy" && t.status !== "queued" ? <Link href={`/projects/${project.id}/strategy`} className="mt-2 inline-block text-[12px] text-brand-300 underline">فتح ملف الاستراتيجية</Link> : null}
                {t.kind === "plan" && t.status === "delivered" ? <Link href={`/projects/${project.id}`} className="mt-2 inline-block text-[12px] text-brand-300 underline">فتح الكالندر</Link> : null}
                {Array.isArray(t.output.warnings) && t.output.warnings.length ? <p className="mt-2 text-[11px] leading-5 text-amber-300/80">{(t.output.warnings as string[]).join(" · ")}</p> : null}
                {Array.isArray(t.output.modelsUsed) && t.output.modelsUsed.length ? <p className="mt-2 font-mono text-[10px] text-white/35" dir="ltr">via {(t.output.modelsUsed as string[]).join(", ")}</p> : null}
                {Array.isArray(t.output.fallbackLog) && t.output.fallbackLog.length ? <p className="mt-1 text-[11px] leading-5 text-amber-300/80">⚡ انتقل لموديل احتياطي: {(t.output.fallbackLog as string[]).slice(0, 3).join(" · ")}</p> : null}
                {t.error ? <p className="mt-2 rounded-lg bg-rose-500/10 p-2 text-[11px] leading-5 text-rose-200" dir="auto">{t.error}</p> : null}
                {t.status === "failed" ? <Button size="sm" variant="outline" className="mt-2" onClick={() => void retry(t.id)}><RotateCcw className="h-3.5 w-3.5" /> إعادة المحاولة</Button> : null}
              </article>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
