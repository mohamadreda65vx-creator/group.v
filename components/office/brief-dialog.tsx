"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { listBrands } from "@/lib/supabase/brands";
import type { Brand, BrandAccount, Platform } from "@/lib/agency/types";

const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "tiktok", label: "TikTok" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X" },
  { id: "youtube", label: "YouTube" },
  { id: "snapchat", label: "Snapchat" },
];

export function BriefDialog({ open, onClose, onCreated, presetBrandId }: { open: boolean; onClose: () => void; onCreated: (projectId: string) => void; presetBrandId?: string }) {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brandId, setBrandId] = useState(presetBrandId ?? "");
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [goals, setGoals] = useState("");
  const [days, setDays] = useState(30);
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const [platforms, setPlatforms] = useState<Platform[]>(["instagram", "facebook"]);
  const [posts, setPosts] = useState(4);
  const [videos, setVideos] = useState(2);
  const [stories, setStories] = useState(3);
  const [accounts, setAccounts] = useState<BrandAccount[]>([]);
  const [refs, setRefs] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    listBrands()
      .then((b) => {
        setBrands(b);
        setBrandId((cur) => cur || presetBrandId || b[0]?.id || "");
      })
      .catch((e: Error) => setError(e.message));
  }, [open, presetBrandId]);

  const brand = brands.find((b) => b.id === brandId);

  async function submit() {
    setError(null);
    if (!brandId) return setError("اختار براند الأول (أو أضف براند جديد من صفحة البراندات).");
    if (!title.trim() || !brief.trim()) return setError("اكتب اسم المشروع والبريف.");
    setBusy(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          brandId, title, brief, goals, durationDays: days, startDate: start, platforms,
          accounts: accounts.filter((a) => a.handle || a.url),
          options: { postsPerWeek: posts, videosPerWeek: videos, storiesPerWeek: stories, referenceImageUrls: refs.split("\n").map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s)) },
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "فشل إنشاء المشروع");
      onCreated(data.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "حصل خطأ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="بريف جديد للفريق"
      description="اكتب البريف وحسابات العميل، والفريق هيبدأ: بحث ← استراتيجية ← خطة ← تصميم وفيديو ← مراجعة."
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>إلغاء</Button>
          <Button variant="primary" size="md" onClick={() => void submit()} disabled={busy}>{busy ? "جاري التجهيز…" : "ابدأ الشغل"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="البراند" required hint={brands.length === 0 ? "لسه مفيش براندات — أضف واحد من صفحة البراندات." : undefined}>
            <Select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
              <option value="">— اختار —</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <Field label="اسم المشروع" required><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: حملة رمضان — 30 يوم" /></Field>
        </div>
        <Field label="البريف" required hint="كل ما تكتب تفاصيل أكتر (المنتجات، العروض، الجمهور، اللي بيميّزهم) الشغل بيطلع أدق.">
          <Textarea value={brief} onChange={(e) => setBrief(e.target.value)} rows={5} />
        </Field>
        <Field label="الأهداف"><Textarea value={goals} onChange={(e) => setGoals(e.target.value)} rows={2} placeholder="زيادة الرسائل على الواتساب، رفع الوعي، …" /></Field>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="مدة الخطة (يوم)"><Input type="number" min={1} max={120} value={days} onChange={(e) => setDays(Number(e.target.value))} /></Field>
          <Field label="تاريخ البداية"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="بوستات/أسبوع"><Input type="number" min={0} max={14} value={posts} onChange={(e) => setPosts(Number(e.target.value))} /></Field>
          <Field label="فيديوهات/أسبوع"><Input type="number" min={0} max={14} value={videos} onChange={(e) => setVideos(Number(e.target.value))} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="ستوريز/أسبوع"><Input type="number" min={0} max={21} value={stories} onChange={(e) => setStories(Number(e.target.value))} /></Field>
          <div className="sm:col-span-3">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-white/45">المنصات</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {PLATFORMS.map((p) => (
                <Checkbox key={p.id} label={p.label} checked={platforms.includes(p.id)} onChange={(e) => setPlatforms((cur) => (e.target.checked ? [...cur, p.id] : cur.filter((x) => x !== p.id)))} />
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-white/45">حسابات العميل (روابط السوشيال)</p>
            <Button size="sm" variant="ghost" onClick={() => setAccounts((a) => [...a, { platform: "instagram", handle: "", url: "" }])}><Plus className="h-3.5 w-3.5" /> إضافة</Button>
          </div>
          {accounts.length === 0 && brand?.accounts.length ? <p className="mb-2 text-[11px] text-white/40">هيستخدم كمان حسابات البراند: {brand.accounts.map((a) => a.handle || a.platform).join("، ")}</p> : null}
          <div className="space-y-2">
            {accounts.map((a, i) => (
              <div key={i} className="grid grid-cols-[110px_1fr_1.4fr_auto] gap-2">
                <Select value={a.platform} onChange={(e) => setAccounts((l) => l.map((x, j) => (j === i ? { ...x, platform: e.target.value } : x)))}>
                  {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </Select>
                <Input dir="ltr" placeholder="@handle" value={a.handle} onChange={(e) => setAccounts((l) => l.map((x, j) => (j === i ? { ...x, handle: e.target.value } : x)))} />
                <Input dir="ltr" placeholder="https://…" value={a.url} onChange={(e) => setAccounts((l) => l.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                <Button variant="ghost" aria-label="حذف" onClick={() => setAccounts((l) => l.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        </div>

        <Field label="صور إلهام من العميل (روابط صور مباشرة أو Pins/بوردات Pinterest، رابط في كل سطر)" hint="الفريق هيدمجها مع صور من Openverse وWikimedia (من غير مفاتيح) وUnsplash وPexels وPixabay وPinterest (لو مربوطين) ويطلّع منها الهوية البصرية. بوردات Pinterest محتاجة Access Token.">
          <Textarea dir="ltr" value={refs} onChange={(e) => setRefs(e.target.value)} rows={3} placeholder="https://…/image.jpg  أو  https://pinterest.com/pin/123…" />
        </Field>
      </div>
    </Modal>
  );
}
