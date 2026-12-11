"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { useGoogleFonts } from "@/components/design/design-canvas";
import { useOffice } from "@/components/office/use-office";
import { Button, ButtonLink } from "@/components/ui/button";
import { getBrandById } from "@/lib/supabase/brands";
import type { Brand, ContentItem, Strategy } from "@/lib/agency/types";

/** A4 document the client receives. "حفظ PDF" uses the browser's print engine so Arabic shaping and fonts are exact. */
export function StrategyDocument({ projectId }: { projectId: string }) {
  const { project, content, loading } = useOffice(projectId);
  const [brand, setBrand] = useState<Brand | null>(null);

  useEffect(() => {
    if (project) void getBrandById(project.brandId).then(setBrand);
  }, [project]);

  const kit = brand?.kit;
  useGoogleFonts(kit ? [kit.headingFont, kit.bodyFont] : []);
  const s = project?.strategy as Strategy | undefined;

  if (loading && !project) return <p className="text-sm text-white/40">جاري التحميل…</p>;
  if (!project || !brand || !kit) return <p className="text-sm text-white/50">المشروع مش موجود.</p>;
  if (!s?.executiveSummary) return <p className="text-sm text-white/50">الاستراتيجية لسه بتتكتب — الاستراتيجي شغّال عليها.</p>;

  const rtl = brand.language === "ar";
  const h = `"${kit.headingFont}","Cairo",sans-serif`;
  const b = `"${kit.bodyFont}","Tajawal",sans-serif`;
  const H2 = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontFamily: h, color: kit.primary, borderInlineStart: `6px solid ${kit.accent}`, paddingInlineStart: 12 }} className="mb-3 mt-9 text-[22px] font-extrabold">{children}</h2>
  );
  const Card = ({ children }: { children: React.ReactNode }) => <div className="mb-3 break-inside-avoid rounded-xl border border-gray-200 bg-gray-50 p-4">{children}</div>;
  const List = ({ items }: { items?: string[] }) => <ul className="list-disc space-y-1 ps-5">{(items ?? []).map((x, i) => <li key={i}>{x}</li>)}</ul>;
  const designs: ContentItem[] = content.filter((c) => c.imageUrls.length > 0 && c.status === "approved").slice(0, 12);

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <ButtonLink href={`/office?project=${project.id}`}>← رجوع للمكتب</ButtonLink>
        <Button variant="primary" size="md" onClick={() => window.print()}><Printer className="h-4 w-4" /> حفظ كـ PDF / طباعة</Button>
      </div>

      <article className="print-area mx-auto max-w-[210mm] rounded-2xl bg-white p-[14mm] text-[13.5px] leading-[1.85] text-gray-800 shadow-card" dir={rtl ? "rtl" : "ltr"} style={{ fontFamily: b }}>
        {/* cover */}
        <header className="mb-8 break-after-page" style={{ minHeight: "240mm" }}>
          <div className="flex h-[120mm] flex-col justify-between rounded-3xl p-10 text-white" style={{ background: `linear-gradient(140deg, ${kit.primary}, ${kit.secondary})` }}>
            {kit.logoOnDarkUrl || kit.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={kit.logoOnDarkUrl || kit.logoUrl} alt={brand.name} crossOrigin="anonymous" style={{ height: 64, width: "auto", objectFit: "contain", alignSelf: "flex-start" }} />
            ) : <span style={{ fontFamily: h }} className="text-2xl font-extrabold">{brand.nameAr || brand.name}</span>}
            <div>
              <p className="mb-2 text-sm opacity-80">{rtl ? "استراتيجية السوشيال ميديا" : "Social Media Strategy"}</p>
              <h1 style={{ fontFamily: h }} className="text-[40px] font-extrabold leading-tight">{project.title}</h1>
              <p className="mt-3 text-sm opacity-80">{project.durationDays} {rtl ? "يوم" : "days"} · {project.startDate}</p>
            </div>
          </div>
          <div className="mt-8">
            <H2>{rtl ? "الملخص التنفيذي" : "Executive summary"}</H2>
            <p>{s.executiveSummary}</p>
            <H2>{rtl ? "التموضع" : "Positioning"}</H2>
            <p>{s.positioning}</p>
            <p className="mt-2 font-bold" style={{ color: kit.primary }}>{s.uniqueValue}</p>
          </div>
        </header>

        <H2>{rtl ? "الجمهور المستهدف" : "Audience"}</H2>
        {s.audiencePersonas?.map((p, i) => (
          <Card key={i}>
            <p style={{ fontFamily: h }} className="font-extrabold">{p.name}</p>
            <p>{p.description}</p>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div><p className="font-bold">{rtl ? "نقاط الألم" : "Pain points"}</p><List items={p.painPoints} /></div>
              <div><p className="font-bold">{rtl ? "الدوافع" : "Motivations"}</p><List items={p.motivations} /></div>
            </div>
          </Card>
        ))}

        <H2>{rtl ? "المنافسين" : "Competitors"}</H2>
        {s.competitors?.map((c, i) => (
          <Card key={i}><p style={{ fontFamily: h }} className="font-extrabold">{c.name}</p><p><b>{rtl ? "قوة: " : "Strengths: "}</b>{c.strengths}</p><p><b>{rtl ? "ضعف: " : "Weaknesses: "}</b>{c.weaknesses}</p><p><b>{rtl ? "فرصتنا: " : "Our opening: "}</b>{c.opportunity}</p></Card>
        ))}

        <H2>SWOT</H2>
        <div className="grid grid-cols-2 gap-3">
          {([["strengths", rtl ? "نقاط القوة" : "Strengths"], ["weaknesses", rtl ? "نقاط الضعف" : "Weaknesses"], ["opportunities", rtl ? "الفرص" : "Opportunities"], ["threats", rtl ? "التهديدات" : "Threats"]] as const).map(([k, l]) => (
            <Card key={k}><p className="font-extrabold" style={{ color: kit.primary }}>{l}</p><List items={s.swot?.[k]} /></Card>
          ))}
        </div>

        <H2>{rtl ? "ركائز المحتوى" : "Content pillars"}</H2>
        {s.pillars?.map((p, i) => (
          <Card key={i}>
            <div className="flex items-center justify-between"><p style={{ fontFamily: h }} className="font-extrabold">{p.name}</p><span className="rounded-full px-3 py-0.5 text-xs font-bold text-white" style={{ background: kit.primary }}>{p.share}%</span></div>
            <div className="my-2 h-2 overflow-hidden rounded-full bg-gray-200"><div className="h-full" style={{ width: `${p.share}%`, background: kit.accent }} /></div>
            <p>{p.description}</p>
            <List items={p.examples} />
          </Card>
        ))}

        <H2>{rtl ? "صوت البراند" : "Brand voice"}</H2>
        <Card>
          <p>{s.voice?.personality}</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2"><div><p className="font-bold">{rtl ? "افعل" : "Do"}</p><List items={s.voice?.do} /></div><div><p className="font-bold">{rtl ? "تجنّب" : "Don't"}</p><List items={s.voice?.dont} /></div></div>
          <p className="mt-2 font-bold">{rtl ? "أمثلة" : "Sample lines"}</p><List items={s.voice?.sampleLines} />
        </Card>

        <H2>{rtl ? "خطة القنوات" : "Channel plan"}</H2>
        {s.channelPlan?.map((c, i) => <Card key={i}><p style={{ fontFamily: h }} className="font-extrabold">{c.platform} — {c.role}</p><p>{c.frequency} · {c.formats?.join("، ")}</p></Card>)}

        <H2>{rtl ? "القمع التسويقي" : "Funnel"}</H2>
        {s.funnel?.map((f, i) => <Card key={i}><p className="font-extrabold">{f.stage}</p><p>{f.goal}</p><p className="text-gray-600">{f.content}</p></Card>)}

        <H2>{rtl ? "مؤشرات الأداء" : "KPIs"}</H2>
        <table className="w-full border-collapse text-[12.5px]">
          <thead><tr style={{ background: kit.primary, color: "#fff" }}><th className="p-2 text-start">{rtl ? "المؤشر" : "KPI"}</th><th className="p-2 text-start">{rtl ? "المستهدف" : "Target"}</th><th className="p-2 text-start">{rtl ? "القياس" : "How"}</th></tr></thead>
          <tbody>{s.kpis?.map((k, i) => <tr key={i} className="border-b border-gray-200 break-inside-avoid"><td className="p-2 font-bold">{k.name}</td><td className="p-2">{k.target}</td><td className="p-2">{k.howToMeasure}</td></tr>)}</tbody>
        </table>

        <H2>{rtl ? `خارطة ${project.durationDays} يوم` : `${project.durationDays}-day roadmap`}</H2>
        {s.roadmap?.map((r, i) => <Card key={i}><p style={{ fontFamily: h }} className="font-extrabold">{r.phase} <span className="font-normal text-gray-500">({r.days})</span></p><p>{r.focus}</p></Card>)}

        {content.length > 0 ? (
          <>
            <H2>{rtl ? "التقويم اليومي" : "Content calendar"}</H2>
            <table className="w-full border-collapse text-[11.5px]">
              <thead><tr style={{ background: kit.secondary, color: "#fff" }}><th className="p-1.5 text-start">{rtl ? "يوم" : "Day"}</th><th className="p-1.5 text-start">{rtl ? "المنصة" : "Platform"}</th><th className="p-1.5 text-start">{rtl ? "النوع" : "Format"}</th><th className="p-1.5 text-start">{rtl ? "الموضوع" : "Topic"}</th><th className="p-1.5 text-start">{rtl ? "الركيزة" : "Pillar"}</th></tr></thead>
              <tbody>{content.map((c) => <tr key={c.id} className="border-b border-gray-200 break-inside-avoid"><td className="p-1.5">{c.day}</td><td className="p-1.5">{c.platform}</td><td className="p-1.5">{c.format}</td><td className="p-1.5">{c.topic}</td><td className="p-1.5">{c.pillar}</td></tr>)}</tbody>
            </table>
          </>
        ) : null}

        {designs.length > 0 ? (
          <>
            <H2>{rtl ? "نماذج من التصميمات المعتمدة" : "Approved design samples"}</H2>
            <div className="grid grid-cols-3 gap-3">
              {designs.map((d) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={d.id} src={d.imageUrls[0]} alt="" crossOrigin="anonymous" className="w-full break-inside-avoid rounded-lg border border-gray-200" />
              ))}
            </div>
          </>
        ) : null}

        <H2>{rtl ? "المخاطر وخطة التعامل" : "Risks"}</H2>
        {s.risks?.map((r, i) => <Card key={i}><p className="font-bold">{r.risk}</p><p>{r.mitigation}</p></Card>)}
        {s.adsAdvice ? (<><H2>{rtl ? "الإعلانات المدفوعة" : "Paid ads"}</H2><p>{s.adsAdvice}</p></>) : null}
      </article>
    </div>
  );
}
