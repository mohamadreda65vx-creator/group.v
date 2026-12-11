"use client";

import { useCallback, useEffect, useState } from "react";
import { ConnectionsPanel } from "@/components/settings/connections-panel";
import { AgentAvatar } from "@/components/office/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { AGENTS } from "@/lib/agency/agents";
import { getSupabaseClient } from "@/lib/supabase/client";

interface Status {
  agents: { id: string; model: string; overridden: boolean; ready: boolean }[];
  providers: Record<string, boolean>;
  referenceSources: string[];
}

const SUGGESTIONS: Record<string, string> = {
  strategist: "anthropic:… | openai:… | google:…",
  designer: "google:… (صور) | openai:… (صور) | fal:… (صور)",
  video: "google:… (فيديو) | fal:… (فيديو)",
};

export function ModelsScreen() {
  const [status, setStatus] = useState<Status | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/status");
    if (res.ok) {
      const d = (await res.json()) as Status;
      setStatus(d);
      setDraft(Object.fromEntries(d.agents.map((a) => [a.id, a.model])));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function save(agentId: string) {
    const client = getSupabaseClient();
    const { data: u } = await client.auth.getUser();
    if (!u.user) return;
    const model = draft[agentId]?.trim();
    if (!/^(anthropic|openai|google|fal):.+/.test(model)) return setMsg("الصيغة لازم تبقى provider:model-id (مثال anthropic:claude-opus-5-5)");
    const { error } = await client.from("agent_settings").upsert({ owner_ref: u.user.id, agent_id: agentId, model });
    setMsg(error ? error.message : "اتحفظ ✓ (يسري على المهام الجاية)");
    await load();
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="الإعدادات" title="الربط والموديلات" description="اربط المزوّدين بمفاتيحك من هنا، وبعدين اختار موديل لكل موظف حسب تخصصه — من غير ما تلمس الكود." />
      {msg ? <Notice tone="info">{msg}</Notice> : null}

      <ConnectionsPanel onChanged={() => void load()} />

      <div>
        <h3 className="text-sm font-semibold text-white">موديل كل موظف</h3>
        <p className="text-[11px] text-white/45">الصيغة provider:model-id — راجع أسماء الموديلات من توثيق المزوّد.</p>
      </div>

      <div className="space-y-3">
        {AGENTS.map((a) => {
          const s = status?.agents.find((x) => x.id === a.id);
          return (
            <div key={a.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-[220px] items-center gap-3">
                <AgentAvatar look={a.look} size={52} />
                <div><p className="text-sm font-semibold text-white">{a.nameAr} <span className="font-normal text-white/45">· {a.roleAr}</span></p><p className="text-[11px] text-white/40">{a.capability.join(" · ")}</p></div>
              </div>
              <Input dir="ltr" className="font-mono" value={draft[a.id] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [a.id]: e.target.value }))} placeholder={SUGGESTIONS[a.id] ?? "provider:model-id"} />
              <div className="flex items-center gap-2">
                <span className={`text-[11px] ${s?.ready ? "text-emerald-300" : "text-amber-300"}`}>{s?.ready ? "جاهز" : "محتاج مفتاح"}</span>
                <Button onClick={() => void save(a.id)}>حفظ</Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
