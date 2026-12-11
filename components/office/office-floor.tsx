"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Coffee, PackageCheck, Zap } from "lucide-react";
import { AgentAvatar } from "@/components/office/avatar";
import { AGENT_GLOW, KIND_AR, STATUS_AR } from "@/components/office/status";
import { AGENTS } from "@/lib/agency/agents";
import type { AgentId, AgentProfile, Task } from "@/lib/agency/types";
import { cn } from "@/lib/utils";

/* ───────────────────────── layout (percent of the floor) ───────────────────────── */

interface Pt { x: number; y: number }

/** Where each employee sits. Two rows of four on the left, shared rooms on the right. */
const SEAT: Record<AgentId, Pt> = {
  // The manager has a dedicated glass-walled office in the center.
  manager: { x: 50, y: 13 },
  // Each employee has an individual workstation inside a glass partition.
  researcher: { x: 12, y: 42 },
  strategist: { x: 32, y: 42 },
  copywriter: { x: 52, y: 42 },
  art_director: { x: 72, y: 42 },
  designer: { x: 12, y: 82 },
  video: { x: 32, y: 82 },
  reviewer: { x: 52, y: 82 },
};
const DELIVERY: Pt = { x: 90, y: 30 };
const COOLER: Pt = { x: 90, y: 78 };
const MS_PER_UNIT = 34;

const isDone = (t: Task) => t.status === "delivered" || t.status === "approved";
const isWorking = (t: Task) => t.status === "working" || t.status === "needs_compose";

interface Actor extends Pt {
  walking: boolean;
  dur: number; // ms the current move takes
  note: string | null; // short caption while away from the desk
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.9);

/**
 * Moves the employees around the floor:
 *  - when someone delivers a task they walk it to the delivery counter and come back;
 *  - idle people sometimes grab a coffee or visit a colleague;
 *  - the account manager checks on whoever is busy;
 *  - anyone who gets new work goes straight back to their desk.
 */
function useFloorMotion(tasks: Task[]) {
  const [actors, setActors] = useState<Record<AgentId, Actor>>(() =>
    Object.fromEntries(AGENTS.map((a) => [a.id, { ...SEAT[a.id], walking: false, dur: 0, note: null }])) as Record<AgentId, Actor>,
  );
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const actorsRef = useRef(actors);
  actorsRef.current = actors;
  const alive = useRef(true);
  const busy = useRef(new Set<AgentId>());
  const away = useRef(new Set<AgentId>());
  const seenDone = useRef<Set<string> | null>(null);
  const reduced = useRef(false);

  useEffect(() => {
    alive.current = true;
    reduced.current = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    return () => { alive.current = false; };
  }, []);

  const moveTo = useCallback(async (id: AgentId, to: Pt, note: string | null) => {
    const from = actorsRef.current[id] ?? SEAT[id];
    const d = reduced.current ? 0 : Math.max(650, dist(from, to) * MS_PER_UNIT);
    if (!alive.current) return;
    setActors((all) => ({ ...all, [id]: { ...to, walking: d > 0, dur: d, note } }));
    await sleep(d + 60);
    if (!alive.current) return;
    setActors((all) => ({ ...all, [id]: { ...all[id], walking: false } }));
  }, []);

  const trip = useCallback(async (id: AgentId, stops: { to: Pt; hold: number; note: string | null }[]) => {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    away.current.add(id);
    try {
      for (const s of stops) {
        await moveTo(id, s.to, s.note);
        if (!alive.current) return;
        await sleep(s.hold);
      }
      await moveTo(id, SEAT[id], null);
      away.current.delete(id);
    } finally {
      busy.current.delete(id);
    }
  }, [moveTo]);

  // Someone delivered something → walk it to the delivery counter.
  useEffect(() => {
    const done = tasks.filter(isDone);
    if (seenDone.current === null) {
      if (tasks.length === 0) return; // wait for the first real load, don't replay history
      seenDone.current = new Set(done.map((t) => t.id));
      return;
    }
    const fresh = done.filter((t) => !seenDone.current!.has(t.id));
    fresh.forEach((t) => seenDone.current!.add(t.id));
    const byAgent = new Set(fresh.map((t) => t.agent));
    byAgent.forEach((id) => void trip(id, [{ to: { x: DELIVERY.x - 5, y: DELIVERY.y + 9 }, hold: 1100, note: "📦 تسليم" }]));
  }, [tasks, trip]);

  // Housekeeping + small-talk loop.
  useEffect(() => {
    const id = setInterval(() => {
      const list = tasksRef.current;
      const working = new Set(list.filter(isWorking).map((t) => t.agent));
      const idle = AGENTS.filter((a) => !working.has(a.id) && !busy.current.has(a.id));

      // Anyone with work goes back to the desk.
      for (const a of AGENTS) {
        if (working.has(a.id) && away.current.has(a.id) && !busy.current.has(a.id)) void trip(a.id, []);
      }

      // The account manager checks on someone who is busy.
      if (!busy.current.has("manager") && !working.has("manager") && working.size > 0 && Math.random() < 0.45) {
        const targets = [...working].filter((w) => w !== "manager");
        if (targets.length) {
          const t = SEAT[targets[Math.floor(Math.random() * targets.length)]];
          void trip("manager", [{ to: { x: t.x - 8, y: t.y + 4 }, hold: 2200, note: "👀 بتتابع" }]);
          return;
        }
      }

      // Idle people stretch their legs now and then.
      if (idle.length && Math.random() < 0.3) {
        const who = idle[Math.floor(Math.random() * idle.length)];
        if (who.id === "manager") return;
        const mates = idle.filter((m) => m.id !== who.id);
        if (mates.length && Math.random() < 0.5) {
          const m = SEAT[mates[Math.floor(Math.random() * mates.length)].id];
          void trip(who.id, [{ to: { x: m.x + 8, y: m.y + 4 }, hold: 2600, note: "💬 دردشة" }]);
        } else {
          void trip(who.id, [{ to: { x: COOLER.x - 5, y: COOLER.y + 6 }, hold: 2800, note: "☕ قهوة" }]);
        }
      }
    }, 3500);
    return () => clearInterval(id);
  }, [trip]);

  return actors;
}

/* ───────────────────────── pieces ───────────────────────── */

function caption(a: AgentProfile, actor: Actor, mine: Task[]): { text: string; tone: "work" | "warn" | "ok" | "idle" } | null {
  if (actor.note) return { text: actor.note, tone: "idle" };
  const cur = mine.find(isWorking);
  if (cur) return { text: `${KIND_AR[cur.kind]}: ${cur.title.replace(/^[^—]+—\s*/, "").slice(0, 26)}`, tone: "work" };
  if (mine.some((t) => t.status === "failed")) return { text: "فيه مهمة فشلت", tone: "warn" };
  const queued = mine.filter((t) => t.status === "queued");
  if (queued.length) return { text: `مستني دوره · ${queued.length}`, tone: "idle" };
  if (mine.length && mine.every(isDone)) return { text: "خلّص ✓", tone: "ok" };
  return null;
}

function lastModelInfo(mine: Task[]): { model: string | null; fellBack: boolean } {
  const recent = [...mine].reverse().find((t) => Array.isArray(t.output.modelsUsed) || Array.isArray(t.output.fallbackLog));
  if (!recent) return { model: null, fellBack: false };
  const used = Array.isArray(recent.output.modelsUsed) ? (recent.output.modelsUsed as string[]) : [];
  return { model: used[used.length - 1] ?? null, fellBack: Array.isArray(recent.output.fallbackLog) && recent.output.fallbackLog.length > 0 };
}

function Station({ agent, mine, onOpen }: { agent: AgentProfile; mine: Task[]; onOpen: () => void }) {
  const seat = SEAT[agent.id];
  const working = mine.some(isWorking);
  const failed = mine.some((t) => t.status === "failed");
  const done = mine.filter(isDone).length;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${agent.nameAr} — ${agent.roleAr}`}
      className="group absolute z-20 -translate-x-1/2 outline-offset-2"
      style={{ left: `${seat.x}%`, top: `${seat.y + 2}%`, width: "17%", ["--glow" as string]: AGENT_GLOW[agent.id] }}
    >
      {/* desk surface */}
      <div className="desk-top relative h-[74px] rounded-2xl transition group-hover:brightness-125">
        <div className="monitor absolute -top-3 end-3 h-8 w-12 rounded-md">
          <span className={cn("absolute inset-x-1.5 top-1.5 h-0.5 rounded", working ? "bg-emerald-300/80" : "bg-white/15")} />
          <span className={cn("absolute inset-x-1.5 top-3 h-0.5 w-6 rounded", working ? "bg-emerald-300/50" : "bg-white/10")} />
        </div>
        <span className={cn("absolute start-2 top-2 h-2 w-2 rounded-full", working ? "led-working bg-emerald-400" : failed ? "bg-rose-400" : mine.some((t) => t.status === "queued") ? "bg-amber-400" : "bg-white/20")} />
        {done > 0 ? (
          <span className="absolute bottom-2 start-2 flex items-center gap-0.5 text-[9px] tabular-nums text-white/55"><PackageCheck className="h-3 w-3" aria-hidden="true" />{done}</span>
        ) : null}
        <div className="absolute inset-x-2 bottom-1.5 text-center">
          <p className="truncate text-[11px] font-semibold leading-tight text-white/90">{agent.nameAr}</p>
          <p className="truncate text-[9px] leading-tight text-white/45">{agent.roleAr}</p>
        </div>
      </div>
    </button>
  );
}

function Person({ agent, actor, mine, onOpen }: { agent: AgentProfile; actor: Actor; mine: Task[]; onOpen: () => void }) {
  const working = mine.some(isWorking);
  const cap = caption(agent, actor, mine);
  const info = lastModelInfo(mine);
  const seated = !actor.walking && actor.x === SEAT[agent.id].x && actor.y === SEAT[agent.id].y;
  return (
    <div
      className={cn("absolute", seated ? "z-10" : "z-30")}
      style={{
        left: `${actor.x - (seated ? 3 : 0)}%`,
        top: `${actor.y + (seated ? 4 : 0)}%`,
        transform: "translate(-50%, -100%)",
        transition: `left ${actor.dur}ms linear, top ${actor.dur}ms linear`,
      }}
    >
      <button type="button" onClick={onOpen} aria-label={`افتح ${agent.nameAr}`} className="relative block outline-offset-4">
        {cap ? (
          <span
            className={cn(
              "pointer-events-none absolute bottom-full start-1/2 mb-1 max-w-[190px] -translate-x-1/2 whitespace-nowrap rounded-lg border px-2 py-1 text-[10px] leading-none shadow-lg",
              cap.tone === "work" && "border-emerald-400/30 bg-[#0d1f1a] text-emerald-100",
              cap.tone === "warn" && "border-rose-400/40 bg-[#2a1216] text-rose-100",
              cap.tone === "ok" && "border-emerald-400/20 bg-[#0d1f1a] text-emerald-200",
              cap.tone === "idle" && "border-white/10 bg-[#17171d] text-white/70",
            )}
          >
            <span className="block truncate">{cap.text}{cap.tone === "work" ? <span className="caret" /> : null}</span>
          </span>
        ) : null}
        <span className={cn("agent-figure relative mx-auto block", actor.walking ? "agent-walk" : working ? "agent-typing" : "")}>
          <span className={cn("agent-arm agent-arm-left", actor.walking && "agent-arm-swing-left")} aria-hidden="true"><i /></span>
          <span className={cn("agent-arm agent-arm-right", actor.walking && "agent-arm-swing-right")} aria-hidden="true"><i /></span>
          <AgentAvatar look={agent.look} size={66} working={working} />
          <span className="agent-leg agent-leg-left" aria-hidden="true"><i /></span>
          <span className="agent-leg agent-leg-right" aria-hidden="true"><i /></span>
        </span>
        {!seated ? <span className="absolute -bottom-1 start-1/2 h-2 w-9 -translate-x-1/2 rounded-full bg-black/40 blur-[2px]" aria-hidden="true" /> : null}
        {info.fellBack ? (
          <span title={`اشتغل بموديل احتياطي${info.model ? `: ${info.model}` : ""}`} className="absolute -end-1 top-0 grid h-4 w-4 place-items-center rounded-full bg-amber-400 text-black"><Zap className="h-2.5 w-2.5" aria-hidden="true" /></span>
        ) : null}
        {mine.some((t) => t.status === "failed") && !working ? (
          <span className="absolute -start-1 top-0 grid h-4 w-4 place-items-center rounded-full bg-rose-500 text-white"><AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" /></span>
        ) : null}
      </button>
    </div>
  );
}

function ago(iso: string | null): string {
  if (!iso) return "";
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "دلوقتي";
  if (s < 3600) return `من ${Math.round(s / 60)} د`;
  if (s < 86400) return `من ${Math.round(s / 3600)} س`;
  return `من ${Math.round(s / 86400)} يوم`;
}

/* ───────────────────────── main ───────────────────────── */

export function OfficeFloor({ tasks, models, onOpen }: { tasks: Task[]; models: Record<string, string>; onOpen: (id: AgentId) => void }) {
  const actors = useFloorMotion(tasks);
  const byAgent = useMemo(() => {
    const m = new Map<AgentId, Task[]>();
    for (const a of AGENTS) m.set(a.id, []);
    for (const t of tasks) m.get(t.agent)?.push(t);
    return m;
  }, [tasks]);

  const deliveredTotal = tasks.filter(isDone).length;
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(i); }, []);

  const feed = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== "queued")
        .map((t) => ({ t, at: t.finishedAt ?? t.startedAt ?? t.createdAt }))
        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
        .slice(0, 7),
    [tasks],
  );

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-[24px]">
        <div className="office-floor relative min-w-[860px] overflow-hidden rounded-[24px] border border-line" style={{ aspectRatio: "16 / 8.6" }} dir="ltr">
          {/* Real-office layout: glass partitions, individual employee rooms, and a central manager office. */}
          <div className="office-glass-office office-manager-room pointer-events-none absolute" aria-hidden="true">
            <span className="office-room-label">مكتب المدير</span>
            <span className="office-glass-door" />
          </div>
          {AGENTS.filter((a) => a.id !== "manager").map((a) => {
            const seat = SEAT[a.id];
            return (
              <div
                key={`glass-${a.id}`}
                className="office-glass-office office-employee-room pointer-events-none absolute"
                style={{ left: `${seat.x - 9}%`, top: `${seat.y - 19}%`, width: "18%", height: "34%" }}
                aria-hidden="true"
              >
                <span className="office-glass-door" />
              </div>
            );
          })}
          <div className="office-walkway pointer-events-none absolute" aria-hidden="true"><span>الممر الرئيسي</span></div>
          <div className="pointer-events-none absolute inset-y-3 end-3 w-[17%] rounded-2xl border border-dashed border-white/10 bg-white/[0.015]" aria-hidden="true" />

          {/* delivery counter */}
          <div className="absolute z-20 -translate-x-1/2" style={{ left: `${DELIVERY.x}%`, top: `${DELIVERY.y + 6}%`, width: "13%" }} dir="rtl">
            <div className="desk-top relative h-[70px] rounded-2xl px-2 pt-2 text-center">
              <div className="tray-slot mx-auto flex h-8 w-[80%] items-end justify-center gap-0.5 overflow-hidden rounded-md px-1 pb-1">
                {Array.from({ length: Math.min(5, deliveredTotal) }).map((_, i) => <span key={i} className="paper h-4 w-3 rounded-[2px]" style={{ transform: `rotate(${(i - 2) * 4}deg)` }} />)}
              </div>
              <p className="mt-1 flex items-center justify-center gap-1 text-[10px] text-white/60"><PackageCheck className="h-3 w-3" aria-hidden="true" />استلام التسليمات · {deliveredTotal}</p>
            </div>
          </div>

          {/* coffee corner */}
          <div className="absolute z-20 -translate-x-1/2" style={{ left: `${COOLER.x}%`, top: `${COOLER.y + 6}%`, width: "13%" }} dir="rtl">
            <div className="desk-top relative flex h-[60px] items-center justify-center gap-2 rounded-2xl">
              <Coffee className="h-5 w-5 text-amber-300/80" aria-hidden="true" />
              <p className="text-[10px] text-white/55">ركن القهوة</p>
            </div>
          </div>

          {/* desks, then people on top */}
          <div dir="rtl">
            {AGENTS.map((a) => <Station key={`s-${a.id}`} agent={a} mine={byAgent.get(a.id) ?? []} onOpen={() => onOpen(a.id)} />)}
            {AGENTS.map((a) => <Person key={`p-${a.id}`} agent={a} actor={actors[a.id]} mine={byAgent.get(a.id) ?? []} onOpen={() => onOpen(a.id)} />)}
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-line bg-panel p-4">
          <h3 className="mb-2 text-[13px] font-semibold text-white">آخر اللي حصل</h3>
          {feed.length === 0 ? <p className="text-[12px] text-white/40">لسه مفيش نشاط.</p> : (
            <ul className="space-y-1.5">
              {feed.map(({ t, at }) => {
                const a = AGENTS.find((x) => x.id === t.agent)!;
                const used = Array.isArray(t.output.modelsUsed) ? (t.output.modelsUsed as string[]).slice(-1)[0] : null;
                const fell = Array.isArray(t.output.fallbackLog) && t.output.fallbackLog.length > 0;
                return (
                  <li key={t.id} className="flex items-start gap-2 text-[12px]">
                    <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", t.status === "failed" ? "bg-rose-400" : isWorking(t) ? "bg-emerald-400" : "bg-white/40")} />
                    <span className="min-w-0 flex-1 text-white/75">
                      <b className="text-white">{a.nameAr}</b> · {STATUS_AR[t.status]} — <span className="text-white/55">{t.title}</span>
                      {fell ? <span className="ms-1 inline-flex items-center gap-0.5 text-amber-300"><Zap className="h-3 w-3" aria-hidden="true" />كمّل بموديل احتياطي{used ? ` (${used.replace(/^[^:]+:/, "")})` : ""}</span> : null}
                    </span>
                    <span className="shrink-0 text-[10px] text-white/35">{ago(at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-panel p-4">
          <h3 className="mb-2 text-[13px] font-semibold text-white">حالة الفريق</h3>
          <ul className="space-y-1.5">
            {AGENTS.map((a) => {
              const mine = byAgent.get(a.id) ?? [];
              const cur = mine.find(isWorking);
              const failed = mine.some((t) => t.status === "failed");
              return (
                <li key={a.id} className="flex items-center gap-2 text-[12px]">
                  <span className={cn("h-2 w-2 rounded-full", cur ? "led-working bg-emerald-400" : failed ? "bg-rose-400" : mine.some((t) => t.status === "queued") ? "bg-amber-400" : "bg-white/20")} />
                  <span className="w-14 text-white/85">{a.nameAr}</span>
                  <span className="min-w-0 flex-1 truncate text-white/45">{cur ? KIND_AR[cur.kind] : failed ? "فشل" : mine.some((t) => t.status === "queued") ? "منتظر" : "فاضي"}</span>
                  <span className="max-w-[110px] truncate font-mono text-[9px] text-white/35" dir="ltr" title={models[a.id]}>{(models[a.id] ?? a.defaultModel).replace(/^[^:]+:/, "")}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
