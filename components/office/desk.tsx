"use client";

import { AlertTriangle, CheckCircle2, Inbox, PackageCheck } from "lucide-react";
import { AgentAvatar } from "@/components/office/avatar";
import { AGENT_GLOW, KIND_AR, STATUS_AR } from "@/components/office/status";
import type { AgentProfile, Task } from "@/lib/agency/types";
import { cn } from "@/lib/utils";

interface DeskProps {
  agent: AgentProfile;
  model: string;
  tasks: Task[];
  onOpen: () => void;
}

export function Desk({ agent, model, tasks, onOpen }: DeskProps) {
  const current = tasks.find((t) => t.status === "working" || t.status === "needs_compose");
  const queued = tasks.filter((t) => t.status === "queued");
  const delivered = tasks.filter((t) => t.status === "delivered" || t.status === "approved");
  const failed = tasks.filter((t) => t.status === "failed");
  const working = Boolean(current);
  const total = tasks.length;
  const done = delivered.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const recent = delivered.slice(-3).reverse();

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex flex-col rounded-3xl border border-line bg-panel/70 p-4 text-start outline-offset-2 transition hover:-translate-y-0.5 hover:border-brand-400/30 hover:bg-panel-raised/80"
      style={{ ["--glow" as string]: AGENT_GLOW[agent.id] }}
    >
      {/* nameplate */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-white">{agent.nameAr}</p>
          <p className="truncate text-[11px] text-white/50">{agent.roleAr}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {failed.length > 0 ? <AlertTriangle className="h-4 w-4 text-rose-300" aria-label="مهام فشلت" /> : null}
          <span
            className={cn("h-2.5 w-2.5 rounded-full", working ? "led-working bg-emerald-400" : queued.length ? "bg-amber-400" : "bg-white/20")}
            aria-label={working ? "شغّال" : "فاضي"}
          />
        </div>
      </div>

      {/* desk scene */}
      <div className="relative">
        <div className="relative z-10 mx-auto flex w-[86%] flex-col items-center">
          {/* monitor */}
          <div className="monitor relative w-full rounded-xl px-3 pb-2.5 pt-2" style={{ minHeight: 78 }}>
            <p className="mb-1 flex items-center gap-1.5 text-[9px] uppercase tracking-wider text-white/35">
              <span className={cn("h-1.5 w-1.5 rounded-full", working ? "bg-emerald-400" : "bg-white/25")} />
              {current ? STATUS_AR[current.status] : "فاضي"}
            </p>
            <p className={cn("line-clamp-2 text-[11.5px] leading-[1.45] text-white/85", working && "caret")}>
              {current ? current.title : queued[0] ? `التالي: ${queued[0].title}` : done > 0 ? "خلّص كل اللي عليه ✓" : "مستني مهام"}
            </p>
            {working ? (
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-1/3 animate-[shimmer_1.6s_linear_infinite] rounded-full bg-gradient-to-r from-transparent via-emerald-300 to-transparent bg-[length:200%_100%]" />
              </div>
            ) : null}
          </div>
          <div className="h-2 w-10 bg-[#1a1a22]" />
          <div className="h-1 w-20 rounded-full bg-[#1a1a22]" />
        </div>

        {/* person */}
        <div className="pointer-events-none absolute -bottom-3 start-3 z-20">
          <AgentAvatar look={agent.look} size={78} working={working} />
        </div>

        {/* desk surface */}
        <div className="desk-top relative -mt-1 flex h-[88px] items-end justify-between rounded-2xl px-3 pb-2.5">
          {/* inbox */}
          <div className="flex w-[34%] flex-col items-center" title="المهام المستنية">
            <div className="relative h-9 w-full">
              {[0, 1, 2].slice(0, Math.min(3, Math.max(queued.length, 0))).map((i) => (
                <span key={i} className="paper absolute inset-x-1 h-5 rounded-[3px]" style={{ bottom: i * 4, transform: `rotate(${(i - 1) * 2}deg)` }} />
              ))}
              {queued.length === 0 ? <span className="absolute inset-x-1 bottom-0 h-1.5 rounded-sm border border-dashed border-white/15" /> : null}
            </div>
            <p className="mt-1 flex items-center gap-1 text-[9.5px] text-white/50"><Inbox className="h-3 w-3" aria-hidden="true" />{queued.length} في الانتظار</p>
          </div>

          <div className="h-6 w-6 rounded-full bg-[#3b2a1c] shadow-inner" aria-hidden="true" />

          {/* delivery tray — its own slot */}
          <div className="flex w-[34%] flex-col items-center" title="خانة التسليم">
            <div className="tray-slot relative flex h-9 w-full items-end justify-center overflow-hidden rounded-md px-1 pb-1">
              {recent.map((t, i) => (
                <span key={t.id} className="paper drop-in absolute h-5 w-[78%] rounded-[3px]" style={{ bottom: 3 + i * 3.5, ["--rot" as string]: `${(i - 1) * 3}deg`, transform: `rotate(${(i - 1) * 3}deg)`, opacity: 1 - i * 0.12 }} />
              ))}
              {recent.length === 0 ? <span className="mb-1 text-[8.5px] text-white/25">فاضية</span> : null}
            </div>
            <p className="mt-1 flex items-center gap-1 text-[9.5px] text-white/50"><PackageCheck className="h-3 w-3" aria-hidden="true" />{delivered.length} اتسلّم</p>
          </div>
        </div>
      </div>

      {/* footer */}
      <div className="mt-3 flex items-center gap-2">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
          <div className="h-full rounded-full bg-brand-gradient transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[10px] tabular-nums text-white/45">{done}/{total}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate rounded-md border border-line bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] text-white/45" dir="ltr" title={model}>{model.replace(/^[^:]+:/, "")}</span>
        {current ? <span className="text-[10px] text-emerald-300/90">{KIND_AR[current.kind]}</span> : done === total && total > 0 ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> : null}
      </div>
    </button>
  );
}
