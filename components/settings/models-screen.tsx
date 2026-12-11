"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { ConnectionsPanel } from "@/components/settings/connections-panel";
import { AgentAvatar } from "@/components/office/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { agentKind, AGENTS } from "@/lib/agency/agents";
import { getSupabaseClient } from "@/lib/supabase/client";

interface AgentStatus {
  id: string;
  model: string;
  fallbacks: string[];
  autoFallback: boolean;
  overridden: boolean;
  ready: boolean;
  activeChain: string[];
}
interface Status {
  agents: AgentStatus[];
  chainsReady: boolean;
  providers: Record<string, boolean>;
  referenceSources: string[];
}
interface OpenRouterFreeModel { id: string; name: string; modality: string }

interface Draft {
  models: string[]; // [0] = primary, rest = fallbacks in order
  auto: boolean;
}

const VALID = /^(anthropic|openai|google|fal|openrouter):.+/;

/** Ideas to pick from (the field is free text, so any model id from the provider's docs works). */
const SUGGEST: Record<"text" | "image" | "video", string[]> = {
  text: [
    "anthropic:claude-opus-5-5",
    "anthropic:claude-sonnet-5-5",
    "openai:gpt-4.1",
    "google:gemini-2.5-pro",
    "google:gemini-2.5-flash",
    "openrouter:anthropic/claude-sonnet-4.5",
    "openrouter:openai/gpt-4.1",
    "openrouter:google/gemini-2.5-pro",
    "openrouter:x-ai/grok-4.1-fast",
    "openrouter:x-ai/grok-4.1-fast:free",
  ],
  image: [
    "google:gemini-2.5-flash-image",
    "openai:gpt-image-1",
    "openrouter:google/gemini-2.5-flash-image-preview",
    "fal:fal-ai/flux/dev",
  ],
  video: ["google:veo-3.0-generate-001", "google:veo-3.0-fast-generate-001"],
};

export function ModelsScreen() {
  const [status, setStatus] = useState<Status | null>(null);
  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [msg, setMsg] = useState<{ tone: "info" | "success" | "danger" | "warning"; text: string } | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [freeModels, setFreeModels] = useState<OpenRouterFreeModel[]>([]);
  const [freeModelsError, setFreeModelsError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/status");
    if (!res.ok) return;
    const d = (await res.json()) as Status;
    setStatus(d);
    setDraft(Object.fromEntries(d.agents.map((a) => [a.id, { models: [a.model, ...a.fallbacks], auto: a.autoFallback }])));
  }, []);
  useEffect(() => { void load(); }, [load]);

  const loadFreeModels = useCallback(async () => {
    setFreeModelsError(null);
    const res = await fetch("/api/models/openrouter");
    const data = await res.json() as { models?: OpenRouterFreeModel[]; error?: string };
    if (!res.ok) { setFreeModelsError(data.error || "تعذّر تحميل الموديلات."); return; }
    setFreeModels(data.models ?? []);
  }, []);

  const edit = (id: string, fn: (d: Draft) => Draft) => setDraft((all) => ({ ...all, [id]: fn(all[id] ?? { models: [""], auto: true }) }));

  async function save(agentId: string) {
    const d = draft[agentId];
    if (!d) return;
    const models = d.models.map((m) => m.trim()).filter(Boolean);
    if (models.length === 0) return setMsg({ tone: "danger", text: "لازم موديل واحد على الأقل." });
    const bad = models.find((m) => !VALID.test(m));
    if (bad) return setMsg({ tone: "danger", text: `الصيغة لازم تبقى provider:model-id — "${bad}" مش صحيحة (مثال: openrouter:anthropic/claude-sonnet-4.5).` });
    const unique = Array.from(new Set(models));

    setSaving(agentId);
    const client = getSupabaseClient();
    const { data: u } = await client.auth.getUser();
    if (!u.user) {
      setSaving(null);
      return setMsg({ tone: "danger", text: "لازم تسجّل دخول الأول." });
    }
    const row = { owner_ref: u.user.id, agent_id: agentId, model: unique[0], fallbacks: unique.slice(1), auto_fallback: d.auto };
    let { error } = await client.from("agent_settings").upsert(row);
    let note = "";
    if (error && /fallbacks|auto_fallback|column/i.test(error.message)) {
      // Migration 0007 isn't applied yet — keep the primary working so nothing is lost.
      ({ error } = await client.from("agent_settings").upsert({ owner_ref: u.user.id, agent_id: agentId, model: unique[0] }));
      note = " — اتحفظ الموديل الأساسي بس. شغّل ملف 0007_agent_model_chain.sql في Supabase عشان الموديلات الاحتياطية تتحفظ.";
    }
    setSaving(null);
    setMsg(error ? { tone: "danger", text: error.message } : { tone: note ? "warning" : "success", text: `اتحفظ ✓ (يسري على المهام الجاية)${note}` });
    await load();
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="الإعدادات" title="الربط والموديلات" description="اربط المزوّدين بمفاتيحك، وبعدين اختار لكل موظف موديل أساسي + موديلات احتياطية. لو واحد وقع، التاني يكمّل على طول والموظف مايقفش." />
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      {status && !status.chainsReady ? (
        <Notice tone="warning" title="الموديلات الاحتياطية مش مفعّلة لسه">شغّل ملف <code>supabase/migrations/0007_agent_model_chain.sql</code> في Supabase SQL Editor مرة واحدة.</Notice>
      ) : null}

      <ConnectionsPanel onChanged={() => { void load(); void loadFreeModels(); }} />
      <section className="rounded-2xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">موديلات OpenRouter المجانية</h3>
            <p className="mt-1 text-[11px] text-white/45">حمّل القائمة المباشرة، وبعدها انسخ أي موديل إلى خانة الموظف. القائمة بتعرض الموديلات اللي سعر الإدخال والإخراج فيها صفر حسب بيانات OpenRouter.</p>
          </div>
          <Button variant="outline" onClick={() => void loadFreeModels()}>تحميل الموديلات المجانية</Button>
        </div>
        {freeModelsError ? <p className="mt-3 text-xs text-amber-300">{freeModelsError}</p> : null}
        {freeModels.length ? <div className="mt-3 max-h-56 space-y-1 overflow-auto">{freeModels.map((m) => <button key={m.id} type="button" onClick={() => { void navigator.clipboard?.writeText(m.id); setMsg({ tone: "success", text: `تم نسخ ${m.id} — الصقه في خانة الموديل المطلوبة.` }); }} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-start hover:bg-white/5"><span className="min-w-0"><span className="block truncate text-xs text-white/85">{m.name}</span><span dir="ltr" className="block truncate font-mono text-[10px] text-white/40">{m.id}</span></span><span className="shrink-0 text-[10px] text-emerald-300">مجاني · نسخ</span></button>)}</div> : null}
      </section>

      <div>
        <h3 className="text-sm font-semibold text-white">موديلات كل موظف</h3>
        <p className="text-[11px] text-white/45">الأول هو الأساسي، وبعده الاحتياطي بالترتيب. الصيغة <span dir="ltr" className="font-mono">provider:model-id</span> — المزوّدين: anthropic · openai · google · fal · openrouter.</p>
      </div>

      <div className="space-y-3">
        {AGENTS.map((a) => {
          const s = status?.agents.find((x) => x.id === a.id);
          const d = draft[a.id] ?? { models: [""], auto: true };
          const listId = `models-${a.id}`;
          return (
            <div key={a.id} className="rounded-2xl border border-line bg-panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-[220px] items-center gap-3">
                  <AgentAvatar look={a.look} size={52} />
                  <div>
                    <p className="text-sm font-semibold text-white">{a.nameAr} <span className="font-normal text-white/45">· {a.roleAr}</span></p>
                    <p className="text-[11px] text-white/40">{a.capability.join(" · ")}</p>
                  </div>
                </div>
                <span className={`text-[11px] ${s?.ready ? "text-emerald-300" : "text-amber-300"}`}>
                  {s?.ready ? `جاهز · ${s.activeChain.length} موديل شغّال` : "محتاج مفتاح"}
                </span>
              </div>

              <datalist id={listId}>{SUGGEST[agentKind(a)].map((m) => <option key={m} value={m} />)}</datalist>
              <div className="mt-3 space-y-2">
                {d.models.map((m, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-[11px] text-white/45">{i === 0 ? "الأساسي" : `احتياطي ${i}`}</span>
                    <Input
                      dir="ltr"
                      className="font-mono"
                      list={listId}
                      value={m}
                      placeholder="provider:model-id"
                      onChange={(e) => edit(a.id, (x) => ({ ...x, models: x.models.map((v, j) => (j === i ? e.target.value : v)) }))}
                    />
                    <Button variant="ghost" aria-label="فوق" disabled={i === 0} onClick={() => edit(a.id, (x) => { const n = [...x.models]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return { ...x, models: n }; })}><ArrowUp className="h-4 w-4" /></Button>
                    <Button variant="ghost" aria-label="تحت" disabled={i === d.models.length - 1} onClick={() => edit(a.id, (x) => { const n = [...x.models]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return { ...x, models: n }; })}><ArrowDown className="h-4 w-4" /></Button>
                    <Button variant="ghost" aria-label="حذف" disabled={d.models.length === 1} onClick={() => edit(a.id, (x) => ({ ...x, models: x.models.filter((_, j) => j !== i) }))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <Button variant="outline" onClick={() => edit(a.id, (x) => ({ ...x, models: [...x.models, ""] }))}><Plus className="h-4 w-4" /> موديل احتياطي</Button>
                  <label className="flex cursor-pointer items-center gap-2 text-[12px] text-white/60">
                    <input type="checkbox" checked={d.auto} onChange={(e) => edit(a.id, (x) => ({ ...x, auto: e.target.checked }))} />
                    كمّل تلقائيًا بأي موديل متاح من المزوّدين اللي مربوطين
                  </label>
                </div>
                <Button variant="primary" onClick={() => void save(a.id)} disabled={saving === a.id}>{saving === a.id ? "…" : "حفظ"}</Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
