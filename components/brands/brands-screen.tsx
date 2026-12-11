"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Palette, Pencil, Plus, Rocket, Trash2 } from "lucide-react";
import { BrandForm, blankBrand } from "@/components/brands/brand-form";
import { BriefDialog } from "@/components/office/brief-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { deleteBrand, listBrands, saveBrand } from "@/lib/supabase/brands";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { Brand } from "@/lib/agency/types";

export function BrandsScreen() {
  const router = useRouter();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [removing, setRemoving] = useState<Brand | null>(null);
  const [briefFor, setBriefFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setBrands(await listBrands());
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر التحميل");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) void load();
    else setLoaded(true);
  }, [load]);

  async function save(b: Brand) {
    setBusy(true);
    setError(null);
    try {
      await saveBrand(b, b.id || undefined);
      setEditing(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "فشل الحفظ");
    } finally {
      setBusy(false);
    }
  }

  if (!isSupabaseConfigured) return <Notice tone="warning" title="Supabase مش متظبط">ضيف مفاتيح Supabase في ملف البيئة.</Notice>;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="البراندات"
        title="براندات العملاء"
        description="كل براند ليه هوية ولوجو وخطوط وألوان وستايل بصري خاص بيه، والتصميمات بتتبني عليهم."
        actions={<Button variant="primary" size="md" onClick={() => { setError(null); setEditing(blankBrand()); }}><Plus className="h-4 w-4" /> براند جديد</Button>}
      />
      {error && !editing ? <Notice tone="danger">{error}</Notice> : null}

      {loaded && brands.length === 0 ? (
        <EmptyState icon={<Palette className="h-5 w-5" />} title="مفيش براندات لسه" description="أضف أول براند بهويته (ألوان، خطوط، لوجو) وبعدها ابعت بريف للفريق." action={<Button variant="primary" size="md" onClick={() => setEditing(blankBrand())}><Plus className="h-4 w-4" /> براند جديد</Button>} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {brands.map((b) => (
          <article key={b.id} className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card">
            <div className="flex h-24 items-center justify-center" style={{ background: `linear-gradient(135deg, ${b.kit.primary}, ${b.kit.secondary})` }}>
              {b.kit.logoOnDarkUrl || b.kit.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.kit.logoOnDarkUrl || b.kit.logoUrl} alt={b.name} className="max-h-14 max-w-[60%] object-contain" />
              ) : <span className="text-2xl font-bold text-white/90" style={{ fontFamily: b.kit.headingFont }}>{b.nameAr || b.name}</span>}
            </div>
            <div className="space-y-3 p-4">
              <div>
                <h3 className="text-[15px] font-semibold text-white">{b.name}</h3>
                <p className="text-[11px] text-white/45">{[b.industry, b.city, b.country].filter(Boolean).join(" · ") || "—"}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {[b.kit.primary, b.kit.secondary, b.kit.accent, b.kit.background, b.kit.text].map((c, i) => <span key={i} className="h-5 w-5 rounded-md border border-white/10" style={{ background: c }} title={c} />)}
                <span className="ms-auto text-[10px] text-white/40" dir="ltr">{b.kit.headingFont} / {b.kit.bodyFont}</span>
              </div>
              <div className="flex gap-2">
                <Button variant="primary" className="flex-1" onClick={() => setBriefFor(b.id)}><Rocket className="h-3.5 w-3.5" /> بريف للفريق</Button>
                <Button onClick={() => { setError(null); setEditing(b); }} aria-label="تعديل"><Pencil className="h-3.5 w-3.5" /></Button>
                <Button variant="ghost" onClick={() => setRemoving(b)} aria-label="حذف"><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} size="xl" title={editing?.id ? "تعديل البراند" : "براند جديد"}>
        {editing ? <BrandForm initial={editing} busy={busy} error={error} onSubmit={(b) => void save(b)} onCancel={() => setEditing(null)} /> : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        title="حذف البراند؟"
        description="هيتحذف البراند وكل مشاريعه ومحتواه نهائيًا."
        confirmLabel="احذف"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try { await deleteBrand(removing.id); } catch (e) { setError(e instanceof Error ? e.message : "فشل الحذف"); }
          setRemoving(null);
          await load();
        }}
      />

      <BriefDialog open={Boolean(briefFor)} presetBrandId={briefFor ?? undefined} onClose={() => setBriefFor(null)} onCreated={(id) => router.push(`/office?project=${id}`)} />
    </div>
  );
}
