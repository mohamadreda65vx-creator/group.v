"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Zap } from "lucide-react";
import { KIND_AR } from "@/components/office/status";
import { AGENTS } from "@/lib/agency/agents";
import type { AgentId, Task } from "@/lib/agency/types";
import {
  buildOffice, Choreo, COFFEE_FACE, COFFEE_STAND, DELIVERY_COUNTER, DELIVERY_STAND, AISLE_Z, SEATS, disposeScene,
  type OfficeParts,
} from "@/lib/office3d/scene";
import { cn } from "@/lib/utils";

const isDone = (t: Task) => t.status === "delivered" || t.status === "approved";
const isWorking = (t: Task) => t.status === "working" || t.status === "needs_compose";

const CAM_PERSP = { pos: new THREE.Vector3(0, 11.8, 19.5), target: new THREE.Vector3(0, 0.9, -0.2) };
const CAM_TOP = { pos: new THREE.Vector3(0, 31.5, -0.8), target: new THREE.Vector3(0, 0, -0.8) };

function caption(note: string | null, mine: Task[]): { text: string; tone: "work" | "warn" | "ok" | "idle" } | null {
  if (note) return { text: note, tone: "idle" };
  const cur = mine.find(isWorking);
  if (cur) return { text: `${KIND_AR[cur.kind]}: ${cur.title.replace(/^[^—]+—\s*/, "").slice(0, 26)}`, tone: "work" };
  if (mine.some((t) => t.status === "failed")) return { text: "فيه مهمة فشلت", tone: "warn" };
  const queued = mine.filter((t) => t.status === "queued");
  if (queued.length) return { text: `مستني دوره · ${queued.length}`, tone: "idle" };
  if (mine.length && mine.every(isDone)) return { text: "خلّص ✓", tone: "ok" };
  return null;
}

function usedFallback(mine: Task[]): boolean {
  const recent = [...mine].reverse().find((t) => Array.isArray(t.output.modelsUsed) || Array.isArray(t.output.fallbackLog));
  return Boolean(recent && Array.isArray(recent.output.fallbackLog) && recent.output.fallbackLog.length > 0);
}

export function Office3D({ tasks, models, onOpen, onUnsupported }: { tasks: Task[]; models: Record<string, string>; onOpen: (id: AgentId) => void; onUnsupported?: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef(new Map<AgentId, HTMLDivElement>());
  const choreoRef = useRef<Choreo | null>(null);
  const partsRef = useRef<OfficeParts | null>(null);
  const camModeRef = useRef<"persp" | "top">("persp");
  const camAnimRef = useRef(0);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const onUnsupportedRef = useRef(onUnsupported);
  onUnsupportedRef.current = onUnsupported;

  const [notes, setNotes] = useState<Partial<Record<AgentId, string | null>>>({});
  const [camMode, setCamMode] = useState<"persp" | "top">("persp");
  const [ready, setReady] = useState(false);

  const byAgent = useMemo(() => {
    const m = new Map<AgentId, Task[]>();
    for (const a of AGENTS) m.set(a.id, []);
    for (const t of tasks) m.get(t.agent)?.push(t);
    return m;
  }, [tasks]);

  /* ───────── scene lifecycle ───────── */
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      onUnsupportedRef.current?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    mount.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const parts = buildOffice(scene);
    partsRef.current = parts;
    const choreo = new Choreo(scene);
    choreo.onNote = (id, n) => setNotes((cur) => ({ ...cur, [id]: n }));
    choreoRef.current = choreo;

    const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 120);
    camera.position.copy(CAM_PERSP.pos);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(CAM_PERSP.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.panSpeed = 0.85;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 1.0;
    controls.minDistance = 1.8;
    controls.maxDistance = 48;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = 1.56;
    controls.update();

    const resize = () => {
      const w = mount.clientWidth || 800, h = mount.clientHeight || 450;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    /* click on a person */
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects([...choreo.actors.values()].map((a) => a.person.group), true);
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o && !o.userData.agentId) o = o.parent;
        if (o) { onOpenRef.current(o.userData.agentId as AgentId); break; }
      }
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    const clock = new THREE.Clock();
    const v = new THREE.Vector3();
    let t = 0;
    renderer.setAnimationLoop(() => {
      const dt = Math.min(0.05, clock.getDelta());
      t += dt;
      const list = tasksRef.current;
      const working = new Set(list.filter(isWorking).map((x) => x.agent));
      choreo.update(dt, t, working, parts.screens);

      const delivered = list.filter(isDone).length;
      parts.papers.forEach((p, i) => { p.visible = i < Math.min(parts.papers.length, delivered); });

      if (camAnimRef.current > 0) {
        const goal = camModeRef.current === "top" ? CAM_TOP : CAM_PERSP;
        camera.position.lerp(goal.pos, 0.09);
        controls.target.lerp(goal.target, 0.09);
        camAnimRef.current -= 1;
      }
      controls.update();
      renderer.render(scene, camera);

      /* name tags follow the heads */
      const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
      for (const a of choreo.actors.values()) {
        const el = labelRefs.current.get(a.id);
        if (!el) continue;
        a.person.head.getWorldPosition(v);
        v.y += 0.55;
        v.project(camera);
        const hidden = v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1;
        el.style.opacity = hidden ? "0" : "1";
        el.style.pointerEvents = hidden ? "none" : "auto";
        el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
        el.style.zIndex = String(Math.round((1 - v.z) * 1000));
      }
    });
    setReady(true);

    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      disposeScene(scene);
      renderer.dispose();
      renderer.domElement.remove();
      choreoRef.current = null;
      partsRef.current = null;
    };
  }, []);

  /* ───────── who walks where ───────── */
  const seenDone = useRef<Set<string> | null>(null);
  useEffect(() => {
    const choreo = choreoRef.current;
    if (!choreo) return;
    const done = tasks.filter(isDone);
    if (seenDone.current === null) {
      if (tasks.length === 0) return;
      seenDone.current = new Set(done.map((x) => x.id));
      return;
    }
    const fresh = done.filter((x) => !seenDone.current!.has(x.id));
    fresh.forEach((x) => seenDone.current!.add(x.id));
    new Set(fresh.map((x) => x.agent)).forEach((id) =>
      choreo.startTrip(id, DELIVERY_STAND, { hold: 1.5, note: "📦 تسليم", face: DELIVERY_COUNTER, carry: true }),
    );
  }, [tasks, ready]);

  useEffect(() => {
    const id = setInterval(() => {
      const choreo = choreoRef.current;
      if (!choreo) return;
      const list = tasksRef.current;
      const working = new Set(list.filter(isWorking).map((x) => x.agent));
      const idle = AGENTS.filter((a) => !working.has(a.id) && !choreo.isBusy(a.id));

      for (const a of AGENTS) {
        const act = choreo.actors.get(a.id);
        if (act && working.has(a.id) && !act.busy && !act.wantSit) act.wantSit = true;
      }

      if (!choreo.isBusy("manager") && !working.has("manager") && working.size > 0 && Math.random() < 0.5) {
        const targets = [...working].filter((w) => w !== "manager");
        if (targets.length) {
          const s = SEATS[targets[Math.floor(Math.random() * targets.length)]];
          const rowB = s.chair[1] > 0;
          choreo.startTrip("manager", [s.chair[0] + 0.9, AISLE_Z], { hold: 2.6, note: "👀 بتتابع", face: [s.chair[0], rowB ? s.chair[1] : s.desk[1] - 1] });
          return;
        }
      }
      if (idle.length && Math.random() < 0.3) {
        const who = idle[Math.floor(Math.random() * idle.length)];
        if (who.id === "manager") return;
        const mates = idle.filter((m) => m.id !== who.id);
        if (mates.length && Math.random() < 0.5) {
          const s = SEATS[mates[Math.floor(Math.random() * mates.length)].id];
          choreo.startTrip(who.id, [s.chair[0] + 0.9, AISLE_Z], { hold: 3, note: "💬 دردشة", face: [s.chair[0], s.chair[1]] });
        } else {
          choreo.startTrip(who.id, COFFEE_STAND, { hold: 3.2, note: "☕ قهوة", face: COFFEE_FACE });
        }
      }
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const setCam = (m: "persp" | "top") => { camModeRef.current = m; camAnimRef.current = 80; setCamMode(m); };

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-line bg-[#dbe7f5]" style={{ aspectRatio: "16 / 9", minHeight: 420 }}>
      <div ref={mountRef} className="absolute inset-0" dir="ltr">
        {/* name tags (positioned every frame from the 3D heads) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" dir="rtl">
          {AGENTS.map((a) => {
            const mine = byAgent.get(a.id) ?? [];
            const cap = caption(notes[a.id] ?? null, mine);
            const failed = mine.some((x) => x.status === "failed") && !mine.some(isWorking);
            return (
              <div
                key={a.id}
                ref={(el) => { if (el) labelRefs.current.set(a.id, el); else labelRefs.current.delete(a.id); }}
                className="absolute left-0 top-0 will-change-transform"
                style={{ opacity: 0 }}
              >
                <button
                  type="button"
                  onClick={() => onOpen(a.id)}
                  title={models[a.id] ?? a.defaultModel}
                  className="group flex max-w-[210px] flex-col items-center gap-1 outline-offset-2"
                >
                  {cap && (cap.tone === "work" || cap.tone === "warn") ? (
                    <span className={cn(
                      "max-w-[200px] truncate rounded-md border px-2 py-0.5 text-[10px] leading-4 shadow-md",
                      cap.tone === "work" && "border-emerald-500/40 bg-emerald-50 text-emerald-900",
                      cap.tone === "warn" && "border-rose-500/40 bg-rose-50 text-rose-900",
                      cap.tone === "ok" && "border-emerald-500/30 bg-white/90 text-emerald-800",
                      cap.tone === "idle" && "border-black/10 bg-white/90 text-slate-700",
                    )}>{cap.text}</span>
                  ) : null}
                  <span className="flex max-w-[150px] items-center gap-2 rounded-full border border-white/35 bg-slate-950/90 px-3 py-1.5 text-white shadow-xl backdrop-blur-md transition group-hover:bg-slate-900">
                    <span className={cn("h-2 w-2 shrink-0 rounded-full ring-2 ring-white/15", mine.some(isWorking) ? "led-working bg-emerald-400" : failed ? "bg-rose-400" : mine.some((x) => x.status === "queued") ? "bg-amber-400" : "bg-slate-400")} />
                    <span className="flex min-w-0 flex-col items-start leading-tight">
                      <b className="truncate text-[11px] font-bold">{a.nameAr}</b>
                      <span className="max-w-[112px] truncate text-[8px] text-white/65">{a.roleAr}</span>
                    </span>
                    {usedFallback(mine) ? <Zap className="h-3 w-3 shrink-0 text-amber-300" aria-label="اشتغل بموديل احتياطي" /> : null}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="absolute start-3 top-3 z-10 flex rounded-xl border border-black/10 bg-white/85 p-0.5 text-[11px] shadow backdrop-blur" role="tablist" aria-label="زاوية الكاميرا">
        <button type="button" role="tab" aria-selected={camMode === "persp"} onClick={() => setCam("persp")} className={cn("rounded-lg px-3 py-1", camMode === "persp" ? "bg-slate-900 text-white" : "text-slate-600")}>قريب</button>
        <button type="button" role="tab" aria-selected={camMode === "top"} onClick={() => setCam("top")} className={cn("rounded-lg px-3 py-1", camMode === "top" ? "bg-slate-900 text-white" : "text-slate-600")}>من فوق</button>
      </div>
      <p className="pointer-events-none absolute bottom-2 end-3 z-10 text-[10px] text-slate-500/80">اسحب بالزر الأيسر للدوران · الأيمن للتحريك · العجلة للتقريب والإبعاد · اضغط موظف لفتح ملفه</p>
      {!ready ? <div className="absolute inset-0 grid place-items-center text-sm text-slate-500">بيحمّل المكتب…</div> : null}
    </div>
  );
}
