"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, KeyRound, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";

interface KeyInfo {
  provider: string;
  label: string;
  help: string;
  group: "model" | "images";
  source: "saved" | "server" | null;
  last4: string;
  verified: boolean;
}

export function ConnectionsPanel({ onChanged }: { onChanged: () => void }) {
  const [keys, setKeys] = useState<KeyInfo[]>([]);
  const [storageReady, setStorageReady] = useState(true);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "danger" | "warning"; text: string } | null>(null);
  const [report, setReport] = useState<{ source: string; ok: boolean; count: number; error?: string }[] | null>(null);
  const [testing, setTesting] = useState(false);

  async function testSources() {
    setTesting(true);
    setReport(null);
    try {
      const res = await fetch("/api/refs/test");
      const d = (await res.json()) as { report?: typeof report; error?: string };
      if (!res.ok || !d.report) setMsg({ tone: "danger", text: d.error ?? "فشل الاختبار" });
      else setReport(d.report);
    } finally {
      setTesting(false);
    }
  }

  const load = useCallback(async () => {
    const res = await fetch("/api/keys");
    if (!res.ok) return;
    const d = (await res.json()) as { keys: KeyInfo[]; storageReady: boolean };
    setKeys(d.keys);
    setStorageReady(d.storageReady);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function connect(provider: string) {
    const key = draft[provider]?.trim();
    if (!key) return;
    setBusy(provider);
    setMsg(null);
    const res = await fetch("/api/keys", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider, key }) });
    const d = (await res.json()) as { error?: string; verified?: boolean; note?: string };
    setBusy(null);
    if (!res.ok) return setMsg({ tone: "danger", text: d.error ?? "فشل الربط" });
    setDraft((x) => ({ ...x, [provider]: "" }));
    setMsg({ tone: d.verified ? "success" : "warning", text: d.verified ? "اتربط واتأكدنا إن المفتاح شغّال ✓" : (d.note ?? "اتحفظ، بس المزوّد ده ماينفعش نتحقق منه مسبقًا — هتتأكد أول مرة يشتغل.") });
    await load();
    onChanged();
  }

  async function disconnect(provider: string) {
    setBusy(provider);
    await fetch(`/api/keys?provider=${provider}`, { method: "DELETE" });
    setBusy(null);
    await load();
    onChanged();
  }

  const group = (g: "model" | "images", title: string, sub: string) => (
    <section>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mb-3 text-[11px] text-white/45">{sub}</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {keys.filter((k) => k.group === g).map((k) => (
          <div key={k.provider} className="rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 text-[13px] font-semibold text-white"><KeyRound className="h-4 w-4 text-brand-300" aria-hidden="true" />{k.label}</p>
                <a href={k.help} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-brand-300 hover:underline">هات المفتاح من هنا <ExternalLink className="h-3 w-3" /></a>
              </div>
              {k.source ? (
                <span className="flex items-center gap-1 rounded-lg bg-emerald-400/10 px-2 py-1 text-[11px] text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {k.source === "saved" ? `متصل ••••${k.last4}` : "متصل من السيرفر"}
                </span>
              ) : <span className="rounded-lg bg-white/[0.05] px-2 py-1 text-[11px] text-white/40">مش متصل</span>}
            </div>
            <div className="mt-3 flex gap-2">
              <Input dir="ltr" type="password" autoComplete="off" spellCheck={false} placeholder={k.source === "saved" ? "الصق مفتاح جديد للاستبدال" : "الصق المفتاح هنا"} value={draft[k.provider] ?? ""} onChange={(e) => setDraft((x) => ({ ...x, [k.provider]: e.target.value }))} />
              <Button variant="primary" onClick={() => void connect(k.provider)} disabled={busy === k.provider || !draft[k.provider]?.trim()}>{busy === k.provider ? "…" : "ربط"}</Button>
              {k.source === "saved" ? <Button variant="ghost" aria-label="فصل" onClick={() => void disconnect(k.provider)} disabled={busy === k.provider}><Trash2 className="h-4 w-4" /></Button> : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="space-y-6">
      {!storageReady ? <Notice tone="warning" title="تخزين المفاتيح مش جاهز">شغّل ملف <code>0006_provider_keys.sql</code> في Supabase وتأكد إن <code>SUPABASE_SERVICE_ROLE_KEY</code> متضاف على السيرفر.</Notice> : null}
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      <Notice tone="info" title="المفاتيح بتتخزن مشفّرة على السيرفر">
        المفتاح بيتحقق منه الأول بمكالمة قراءة بسيطة، وبعدها بيتحفظ مشفّر (AES-256) ومابيرجعش للمتصفح تاني. بتظهر بس آخر 4 حروف.
      </Notice>
      {group("model", "موديلات الذكاء الاصطناعي", "كل موظف بيشتغل بالمزوّد اللي تختاره له في الأسفل.")}
      {group("images", "مصادر الإلهام البصري", "Openverse وWikimedia شغّالين من غير مفاتيح. الباقي اختياري — كل مصدر بيدّي ياسمين صور مرجعية جديدة. Pinterest مالوش بحث عام مفتوح: الـ Token بيقرا بوردات حسابك، ولينكات الـ Pins بتتفتح من البريف.")}
      <div className="rounded-2xl border border-line bg-panel p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-semibold text-white">اختبار مصادر الصور</p>
          <Button variant="outline" onClick={() => void testSources()} disabled={testing}>{testing ? "بيجرّب…" : "جرّب كل المصادر دلوقتي"}</Button>
        </div>
        {report ? (
          <ul className="mt-3 space-y-1.5 text-[12px]">
            {report.map((r) => (
              <li key={r.source} className="flex items-start gap-2">
                <span className={r.ok ? "text-emerald-300" : "text-rose-300"}>{r.ok ? "✓" : "✗"}</span>
                <span className="font-mono text-white/80" dir="ltr">{r.source}</span>
                <span className="text-white/45">{r.ok ? `${r.count} صورة` : r.error ?? "مفيش نتايج"}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
