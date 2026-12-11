"use client";

import Link from "next/link";
import { FileText, CalendarDays, Film, ImageIcon, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { ContentItem, Project, Strategy, Task } from "@/lib/agency/types";

export function DeliveryRoom({ project, tasks, content }: { project: Project; tasks: Task[]; content: ContentItem[] }) {
  const strategyReady = Boolean((project.strategy as Strategy).executiveSummary);
  const approved = content.filter((c) => c.status === "approved");
  const needs = content.filter((c) => c.status === "needs_changes");
  const videos = content.filter((c) => (c.video as { status?: string }).status === "ready");
  const stratReview = tasks.find((t) => t.kind === "strategy_review");
  const thumbs = approved.flatMap((c) => c.imageUrls.slice(0, 1).map((u) => ({ u, id: c.id }))).slice(0, 14);

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold text-white">غرفة التسليم للعميل</h3>
          <p className="text-[11px] text-white/45">اللي اتراجع واتوافق عليه بس هو اللي بيظهر هنا.</p>
        </div>
        <div className="flex gap-2 text-[11px]">
          <span className="rounded-lg bg-emerald-400/10 px-2 py-1 text-emerald-300">{approved.length} جاهز</span>
          {needs.length > 0 ? <span className="rounded-lg bg-amber-400/10 px-2 py-1 text-amber-300">{needs.length} محتاج تدخّل</span> : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link href={`/projects/${project.id}/strategy`} aria-disabled={!strategyReady} className={`group rounded-2xl border border-line bg-white/[0.025] p-4 transition hover:border-brand-400/30 ${strategyReady ? "" : "pointer-events-none opacity-45"}`}>
          <FileText className="h-5 w-5 text-brand-300" aria-hidden="true" />
          <p className="mt-2 text-[13px] font-medium text-white">ملف الاستراتيجية (PDF)</p>
          <p className="mt-0.5 text-[11px] text-white/45">{strategyReady ? (stratReview?.status === "approved" ? "اتراجع واتوافق عليه" : "جاهز للفتح والطباعة PDF") : "لسه بيتكتب"}</p>
        </Link>
        <Link href={`/projects/${project.id}`} className="rounded-2xl border border-line bg-white/[0.025] p-4 transition hover:border-brand-400/30">
          <CalendarDays className="h-5 w-5 text-brand-300" aria-hidden="true" />
          <p className="mt-2 text-[13px] font-medium text-white">كالندر {project.durationDays} يوم</p>
          <p className="mt-0.5 text-[11px] text-white/45">{content.length} عنصر محتوى</p>
        </Link>
        <div className="rounded-2xl border border-line bg-white/[0.025] p-4">
          <ImageIcon className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          <p className="mt-2 text-[13px] font-medium text-white">تصميمات جاهزة</p>
          <p className="mt-0.5 text-[11px] text-white/45">{content.filter((c) => c.imageUrls.length > 0).length} اتصمّم · {approved.filter((c) => c.imageUrls.length).length} اتوافق عليه</p>
        </div>
        <div className="rounded-2xl border border-line bg-white/[0.025] p-4">
          <Film className="h-5 w-5 text-rose-300" aria-hidden="true" />
          <p className="mt-2 text-[13px] font-medium text-white">فيديوهات</p>
          <p className="mt-0.5 text-[11px] text-white/45">{videos.length} جاهز · {content.filter((c) => (c.video as { status?: string }).status === "generating").length} بيتولّد</p>
        </div>
      </div>

      {thumbs.length > 0 ? (
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] text-white/45"><ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> آخر التصميمات المعتمدة</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {thumbs.map((t) => (
              <Link key={t.u} href={`/projects/${project.id}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.u} alt="" className="h-36 w-auto rounded-xl border border-white/10 shadow-card" loading="lazy" />
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
