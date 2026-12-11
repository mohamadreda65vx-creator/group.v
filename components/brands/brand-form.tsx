"use client";

import { useRef, useState } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormSection, Input, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { uploadBrandFile } from "@/lib/supabase/brands";
import { emptyKit, type Brand } from "@/lib/agency/types";

export const FONTS = [
  "Cairo", "Tajawal", "Almarai", "IBM Plex Sans Arabic", "Noto Kufi Arabic", "Readex Pro", "Changa", "El Messiri", "Lalezar", "Reem Kufi", "Amiri",
  "Poppins", "Montserrat", "Playfair Display", "Inter", "DM Sans", "Bebas Neue", "Oswald",
];

export function blankBrand(): Brand {
  return {
    id: "", name: "", nameAr: "", industry: "", country: "مصر", city: "", language: "ar", dialect: "اللهجة المصرية", tone: "", description: "", audience: "",
    services: [], competitors: [], objectives: [], restricted: "", website: "", accounts: [], kit: { ...emptyKit }, updatedAt: "",
  };
}

const lines = (v: string) => v.split(/[\n،,]/).map((s) => s.trim()).filter(Boolean);

export function BrandForm({ initial, busy, error, onSubmit, onCancel }: { initial: Brand; busy: boolean; error: string | null; onSubmit: (b: Brand) => void; onCancel: () => void }) {
  const [b, setB] = useState<Brand>(initial);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const logoDarkRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Brand>(k: K, v: Brand[K]) => setB((cur) => ({ ...cur, [k]: v }));
  const setKit = <K extends keyof Brand["kit"]>(k: K, v: Brand["kit"][K]) => setB((cur) => ({ ...cur, kit: { ...cur.kit, [k]: v } }));

  async function upload(file: File | undefined, key: "logoUrl" | "logoOnDarkUrl") {
    if (!file) return;
    setUploading(key);
    setUploadError(null);
    try {
      setKit(key, await uploadBrandFile(file, "logos"));
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "فشل الرفع");
    } finally {
      setUploading(null);
    }
  }

  const colorField = (label: string, key: "primary" | "secondary" | "accent" | "background" | "text") => (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="color" value={b.kit[key]} onChange={(e) => setKit(key, e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded-lg border border-line-strong bg-transparent" aria-label={label} />
        <Input dir="ltr" value={b.kit[key]} onChange={(e) => setKit(key, e.target.value)} />
      </div>
    </Field>
  );

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(b);
      }}
    >
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <FormSection title="البراند" description="الفريق بيقرا ده كله قبل أي شغل.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الاسم (إنجليزي/الأصلي)" required><Input required value={b.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="الاسم بالعربي"><Input value={b.nameAr} onChange={(e) => set("nameAr", e.target.value)} /></Field>
          <Field label="المجال"><Input value={b.industry} onChange={(e) => set("industry", e.target.value)} placeholder="مطعم، عيادة، عقارات…" /></Field>
          <Field label="الموقع الإلكتروني"><Input dir="ltr" value={b.website} onChange={(e) => set("website", e.target.value)} /></Field>
          <Field label="الدولة"><Input value={b.country} onChange={(e) => set("country", e.target.value)} /></Field>
          <Field label="المدينة / المنطقة المستهدفة"><Input value={b.city} onChange={(e) => set("city", e.target.value)} /></Field>
          <Field label="لغة المحتوى">
            <Select value={b.language} onChange={(e) => set("language", e.target.value as "ar" | "en")}>
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </Select>
          </Field>
          <Field label="اللهجة"><Input value={b.dialect} onChange={(e) => set("dialect", e.target.value)} placeholder="مصرية، خليجية، فصحى مبسطة…" /></Field>
        </div>
        <Field label="نبذة عن البراند وإرشاداته"><Textarea value={b.description} onChange={(e) => set("description", e.target.value)} rows={3} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="نبرة الصوت"><Input value={b.tone} onChange={(e) => set("tone", e.target.value)} placeholder="ودود، واثق، فكاهي خفيف…" /></Field>
          <Field label="الجمهور المستهدف"><Input value={b.audience} onChange={(e) => set("audience", e.target.value)} /></Field>
          <Field label="الخدمات / المنتجات" hint="افصل بفاصلة أو سطر جديد"><Textarea rows={2} value={b.services.join("، ")} onChange={(e) => set("services", lines(e.target.value))} /></Field>
          <Field label="المنافسين" hint="افصل بفاصلة أو سطر جديد"><Textarea rows={2} value={b.competitors.join("، ")} onChange={(e) => set("competitors", lines(e.target.value))} /></Field>
          <Field label="أهداف البراند"><Textarea rows={2} value={b.objectives.join("، ")} onChange={(e) => set("objectives", lines(e.target.value))} /></Field>
          <Field label="ممنوعات / خطوط حمراء"><Textarea rows={2} value={b.restricted} onChange={(e) => set("restricted", e.target.value)} /></Field>
        </div>
      </FormSection>

      <FormSection title="هوية البراند (Brand Kit)" description="التصميمات بتتركّب بالألوان والخطوط واللوجو دول بالظبط.">
        {uploadError ? <Notice tone="danger">{uploadError}</Notice> : null}
        <div className="grid gap-3 sm:grid-cols-3">
          {colorField("اللون الأساسي", "primary")}
          {colorField("اللون الثانوي (غامق)", "secondary")}
          {colorField("لون التمييز (Accent)", "accent")}
          {colorField("الخلفية", "background")}
          {colorField("لون النص", "text")}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="خط العناوين"><Select value={b.kit.headingFont} onChange={(e) => setKit("headingFont", e.target.value)}>{FONTS.map((f) => <option key={f}>{f}</option>)}</Select></Field>
          <Field label="خط النصوص"><Select value={b.kit.bodyFont} onChange={(e) => setKit("bodyFont", e.target.value)}>{FONTS.map((f) => <option key={f}>{f}</option>)}</Select></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["logoUrl", "اللوجو (للخلفيات الفاتحة)", logoRef], ["logoOnDarkUrl", "اللوجو (للخلفيات الغامقة / الصور)", logoDarkRef]] as const).map(([key, label, ref]) => (
            <Field key={key} label={label} hint="PNG بخلفية شفافة أفضل.">
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-xl border border-line-strong" style={{ background: key === "logoUrl" ? "#fff" : "#16161c" }}>
                  {b.kit[key] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.kit[key]} alt="" className="max-h-full max-w-full object-contain" />
                  ) : <ImagePlus className="h-5 w-5 text-white/30" aria-hidden="true" />}
                </div>
                <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => void upload(e.target.files?.[0], key)} />
                <Button onClick={() => ref.current?.click()} disabled={uploading === key}>{uploading === key ? "جاري الرفع…" : "رفع"}</Button>
              </div>
            </Field>
          ))}
        </div>
        <Field label="وصف الستايل البصري" hint="إزاي شكل البراند في دماغك؟ إضاءة، ألوان، مزاج، أمثلة.">
          <Textarea rows={2} value={b.kit.styleNotes} onChange={(e) => setKit("styleNotes", e.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="لازم (Do)"><Textarea rows={2} value={b.kit.dos} onChange={(e) => setKit("dos", e.target.value)} /></Field>
          <Field label="ممنوع (Don't)"><Textarea rows={2} value={b.kit.donts} onChange={(e) => setKit("donts", e.target.value)} /></Field>
        </div>
      </FormSection>

      <FormSection title="حسابات السوشيال">
        <div className="space-y-2">
          {b.accounts.map((a, i) => (
            <div key={i} className="grid grid-cols-[120px_1fr_1.4fr_auto] gap-2">
              <Input value={a.platform} onChange={(e) => set("accounts", b.accounts.map((x, j) => (j === i ? { ...x, platform: e.target.value } : x)))} placeholder="Instagram" />
              <Input dir="ltr" value={a.handle} onChange={(e) => set("accounts", b.accounts.map((x, j) => (j === i ? { ...x, handle: e.target.value } : x)))} placeholder="@handle" />
              <Input dir="ltr" value={a.url} onChange={(e) => set("accounts", b.accounts.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://…" />
              <Button variant="ghost" aria-label="حذف" onClick={() => set("accounts", b.accounts.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button variant="ghost" onClick={() => set("accounts", [...b.accounts, { platform: "Instagram", handle: "", url: "" }])}><Plus className="h-4 w-4" /> إضافة حساب</Button>
        </div>
      </FormSection>

      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button onClick={onCancel} disabled={busy}>إلغاء</Button>
        <Button type="submit" variant="primary" size="md" disabled={busy || !b.name.trim()}>{busy ? "جاري الحفظ…" : "حفظ البراند"}</Button>
      </div>
    </form>
  );
}
