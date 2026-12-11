"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, FileText } from "lucide-react";
import { useOffice } from "@/components/office/use-office";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import type { ContentItem, ReviewResult, VideoState } from "@/lib/agency/types";

const STATUS: Record<string, { label: string; v: BadgeVariant }> = {
  planned: { label: "مخطّط", v: "neutral" },
  in_progress: { label: "قيد الشغل", v: "info" },
  in_review: { label: "في المراجعة", v: "purple" },
  approved: { label: "معتمد", v: "success" },
  needs_changes: { label: "محتاج تدخّل", v: "warning" },
};
const FORMAT_AR: Record<string, string> = { post: "بوست", carousel: "كاروسيل", story: "ستوري", reel: "ريل", video: "فيديو" };

export function ProjectScreen({ projectId }: { projectId: string }) {
  const { project, content, tasks, loading, error } = useOffice(projectId);
  const [open, setOpen] = useState<ContentItem | null>(null);
  const [filter, setFilter] = useState<string>("all");

  const shown = useMemo(() => content.filter((c) => (filter === "all" ? true : c.status === filter)), [content, filter]);
  const current = open ? content.find((c) => c.id === open.id) ?? open : null;

  if (error) return <p className="text-rose-300">{error}</p>;
  if (loading && !project) return <p className="text-sm text-white/40">جاري التحميل…</p>;
  if (!project) return <p className="text-sm text-white/50">المشروع مش موجود.</p>;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="كالندر المحتوى"
        title={project.title}
        description={`${project.durationDays} يوم من ${project.startDate} · ${content.length} عنصر`}
        actions={
          <div className="flex gap-2">
            <ButtonLink href={`/projects/${project.id}/strategy`} size="md"><FileText className="h-4 w-4" /> ملف الاستراتيجية</ButtonLink>
            <ButtonLink href={`/office?project=${project.id}`} size="md" variant="primary">المكتب <ArrowRight className="h-4 w-4 rtl:rotate-180" /></ButtonLink>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {[["all", "الكل"], ["approved", "معتمد"], ["in_progress", "قيد الشغل"], ["needs_changes", "محتاج تدخّل"], ["planned", "مخطّط"]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 text-xs ${filter === k ? "bg-brand-500/20 text-brand-100" : "text-white/50 hover:bg-white/[0.05]"}`}>{l}</button>
        ))}
      </div>

      {content.length === 0 ? <p className="rounded-2xl border border-dashed border-line-strong p-10 text-center text-sm text-white/45">الخطة لسه ما اتكتبتش — الاستراتيجي شغّال عليها. تابع من <Link href={`/office?project=${project.id}`} className="text-brand-300 underline">المكتب</Link>.</p> : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {shown.map((c) => {
          const st = STATUS[c.status] ?? STATUS.planned;
          const v = c.video as VideoState;
          return (
            <button key={c.id} type="button" onClick={() => setOpen(c)} className="group overflow-hidden rounded-2xl border border-line bg-panel text-start transition hover:-translate-y-0.5 hover:border-brand-400/30">
              <div className="relative aspect-[4/5] bg-[#0c0c10]">
                {c.imageUrls[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imageUrls[0]} alt={c.topic} className="h-full w-full object-cover" loading="lazy" />
                ) : v.status === "ready" && v.url ? (
                  <video src={v.url} className="h-full w-full object-cover" muted playsInline />
                ) : (
                  <div className="flex h-full items-center justify-center p-3 text-center text-[11px] leading-5 text-white/30">{c.topic}</div>
                )}
                <span className="absolute start-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur">يوم {c.day}</span>
                <span className="absolute end-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white/80 backdrop-blur">{FORMAT_AR[c.format] ?? c.format}</span>
              </div>
              <div className="space-y-1.5 p-3">
                <p className="line-clamp-2 text-[12px] leading-5 text-white/85">{c.topic}</p>
                <div className="flex items-center justify-between">
                  <Badge variant={st.v} dot>{st.label}</Badge>
                  {(c.review as ReviewResult).score !== undefined ? <span className="text-[11px] tabular-nums text-white/45">{(c.review as ReviewResult).score}/100</span> : null}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <Modal open={Boolean(current)} onClose={() => setOpen(null)} size="xl" title={current ? `يوم ${current.day} — ${current.topic}` : ""} description={current ? `${current.platform} · ${FORMAT_AR[current.format] ?? current.format} · ${current.pillar}` : undefined}>
        {current ? <ItemDetail item={current} tasks={tasks.filter((t) => t.contentId === current.id).length} /> : null}
      </Modal>
    </div>
  );
}

function ItemDetail({ item }: { item: ContentItem; tasks: number }) {
  const video = item.video as VideoState;
  const review = item.review as ReviewResult;
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-3">
        {item.imageUrls.length === 0 && video.status !== "ready" ? <p className="rounded-xl border border-dashed border-line-strong p-8 text-center text-sm text-white/40">التصميم لسه بيتجهّز.</p> : null}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {item.imageUrls.map((u, i) => (
            <div key={u} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt={`slide ${i + 1}`} className="max-h-[460px] w-auto rounded-xl border border-white/10" />
              <a href={u} download target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-brand-300 hover:underline"><Download className="h-3 w-3" /> تحميل PNG</a>
            </div>
          ))}
        </div>
        {video.url ? (
          <div>
            <video src={video.url} controls playsInline className="max-h-[460px] rounded-xl border border-white/10" />
            <a href={video.url} download target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-brand-300 hover:underline"><Download className="h-3 w-3" /> تحميل الفيديو</a>
          </div>
        ) : video.status === "generating" ? <p className="text-xs text-sky-300">الفيديو بيتولّد…</p> : video.status === "failed" ? <p className="text-xs text-rose-300" dir="auto">{video.error}</p> : null}
      </div>
      <div className="space-y-4 text-[13px] leading-7 text-white/75">
        {item.caption ? <section><h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-white/40">الكابشن</h4><p className="whitespace-pre-line">{item.caption}</p></section> : null}
        {item.hashtags.length ? <p className="text-brand-300" dir="auto">{item.hashtags.join(" ")}</p> : null}
        {video.script ? <section><h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-white/40">سكريبت الفيديو</h4><p className="whitespace-pre-line">{video.script}</p>
          {video.shots?.length ? <ol className="mt-2 list-decimal space-y-1 ps-5 text-[12px]">{video.shots.map((s) => <li key={s.n}>{s.seconds}ث — {s.visual}{s.onScreenText ? ` — «${s.onScreenText}»` : ""}</li>)}</ol> : null}</section> : null}
        {review.score !== undefined ? (
          <section className="rounded-xl border border-line bg-white/[0.025] p-3">
            <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-white/40">مراجعة هدى</h4>
            <p>النتيجة <b className="text-white">{review.score}</b>/100 — {review.verdict === "approve" ? "اعتُمد" : "رُدّ للتعديل"}</p>
            {review.issues?.length ? <ul className="mt-1 list-disc space-y-0.5 ps-5 text-[12px] text-white/60">{review.issues.map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
          </section>
        ) : null}
        <section className="text-[12px] text-white/45"><b className="text-white/60">الاتجاه البصري:</b> {item.visualDirection}</section>
      </div>
    </div>
  );
}
