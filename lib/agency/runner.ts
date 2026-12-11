import "server-only";
import { randomUUID } from "crypto";
import { AsyncLocalStorage } from "async_hooks";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { AGENT_BY_ID, buildModelChain } from "@/lib/agency/agents";
import { brandFromRow, contentFromRow, projectFromRow, taskFromRow } from "@/lib/agency/mappers";
import * as P from "@/lib/agency/prompts";
import { resolveClientRefs, searchReferencesDetailed, type RefImage } from "@/lib/agency/refs";
import { extractJson } from "@/lib/ai/json";
import { withUserKeys } from "@/lib/ai/keys";
import {
  generateImageChain, generateTextChain, parseModel, pollVideo, sizeFor, startVideoChain,
  type Aspect, type Attempt, type ImageInput, type ModelRef,
} from "@/lib/ai/providers";
import type {
  AgentId, Brand, ContentItem, DesignPack, DesignSpec, DesignSystem, Platform, Project,
  ReviewResult, Strategy, Task, TaskStatus, TemplateId, VisualDna,
} from "@/lib/agency/types";

type Db = SupabaseClient<Database>;
type Row = Record<string, unknown>;

export interface RunResult {
  status: TaskStatus | "skipped";
  poll?: boolean;
  error?: string;
}

const TEMPLATES: TemplateId[] = ["photo-overlay", "split", "quote-card", "offer-badge", "minimal-bottom", "big-type", "frame-photo", "carousel-cover"];
const MAX_AUTO_REVISIONS = 2;

/* ─────────────────────────── helpers ─────────────────────────── */

/** Per-task log of which models were tried; saved into the task output so the office can show fallbacks. */
const usage = new AsyncLocalStorage<Attempt[]>();
const note = (attempts: Attempt[]) => usage.getStore()?.push(...attempts);

/**
 * The employee's ordered model chain: their primary, their own fallbacks, the env default, then the auto safety net.
 * Works before migration 0007 is applied (falls back to the single `model` column).
 */
async function resolveModel(db: Db, userId: string, agentId: AgentId): Promise<ModelRef[]> {
  type SettingRow = { model?: string; fallbacks?: unknown; auto_fallback?: boolean };
  const full = await db.from("agent_settings").select("model, fallbacks, auto_fallback").eq("owner_ref", userId).eq("agent_id", agentId).maybeSingle();
  let row = (full.error ? null : full.data) as SettingRow | null;
  if (full.error) {
    const basic = await db.from("agent_settings").select("model").eq("owner_ref", userId).eq("agent_id", agentId).maybeSingle();
    row = basic.data as SettingRow | null;
  }
  const ids = buildModelChain(AGENT_BY_ID[agentId], {
    model: row?.model,
    fallbacks: Array.isArray(row?.fallbacks) ? (row.fallbacks as string[]) : [],
    autoFallback: row?.auto_fallback,
  });
  const chain: ModelRef[] = [];
  for (const id of ids) {
    try {
      chain.push(parseModel(id));
    } catch {
      /* ignore malformed entries */
    }
  }
  if (chain.length === 0) throw new Error("مفيش موديل صالح للموظف ده — راجع صفحة الإعدادات.");
  return chain;
}

async function uploadBytes(db: Db, userId: string, bytes: Buffer, mime: string, folder: string): Promise<string> {
  const ext = mime.includes("png") ? "png" : mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : mime.includes("webp") ? "webp" : mime.includes("mp4") ? "mp4" : "bin";
  const path = `${userId}/${folder}/${randomUUID()}.${ext}`;
  const { error } = await db.storage.from("agency-assets").upload(path, bytes, { contentType: mime, upsert: false });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return db.storage.from("agency-assets").getPublicUrl(path).data.publicUrl;
}

const aspectFor = (item: ContentItem): Aspect => (["story", "reel", "video"].includes(item.format) ? "9:16" : "4:5");
const clamp = (n: unknown, lo: number, hi: number, d: number) => (typeof n === "number" && isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d);

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function loadProject(db: Db, id: string): Promise<{ project: Project; brand: Brand }> {
  const { data: prow, error } = await db.from("projects").select("*").eq("id", id).single();
  if (error || !prow) throw new Error("Project not found.");
  const project = projectFromRow(prow as Row);
  const { data: brow } = await db.from("brands").select("*").eq("id", project.brandId).single();
  if (!brow) throw new Error("Brand not found.");
  return { project, brand: brandFromRow(brow as Row) };
}

async function loadContent(db: Db, id: string): Promise<ContentItem> {
  const { data } = await db.from("content_items").select("*").eq("id", id).single();
  if (!data) throw new Error("Content item not found.");
  return contentFromRow(data as Row);
}

async function taskOutput(db: Db, contentId: string, kind: string): Promise<Row> {
  const { data } = await db.from("tasks").select("output").eq("content_id", contentId).eq("kind", kind).maybeSingle();
  return ((data as { output?: Row } | null)?.output ?? {}) as Row;
}

const text = async (chain: ModelRef[], p: { system: string; prompt: string }, extra: { maxTokens?: number; images?: ImageInput[]; webSearch?: boolean } = {}) => {
  const r = await generateTextChain(chain, { system: p.system, prompt: p.prompt, json: true, ...extra });
  note(r.attempts);
  return r.value;
};

/* ─────────────────────────── entry point ─────────────────────────── */

export function runTask(db: Db, userId: string, taskId: string): Promise<RunResult> {
  return withUserKeys(userId, () => runTaskInner(db, userId, taskId));
}

async function runTaskInner(db: Db, userId: string, taskId: string): Promise<RunResult> {
  const { data: row } = await db.from("tasks").select("*").eq("id", taskId).single();
  if (!row) return { status: "skipped", error: "Task not found" };
  const task = taskFromRow(row as Row);

  const polling = task.kind === "video" && task.status === "working" && typeof task.output.operation === "string";
  if (!polling) {
    const { data: claimed } = await db
      .from("tasks")
      .update({ status: "working", started_at: new Date().toISOString(), attempts: task.attempts + 1, error: null })
      .eq("id", taskId)
      .in("status", ["queued", "revision", "failed"])
      .select("id");
    if (!claimed || claimed.length === 0) return { status: "skipped" };
  }

  const attempts: Attempt[] = [];
  try {
    const result = await usage.run(attempts, () => dispatch(db, userId, task));
    const used = attempts.filter((a) => a.ok).map((a) => a.model);
    const failedOver = attempts.filter((a) => !a.ok);
    if (used.length || failedOver.length) {
      result.output = {
        ...(result.output ?? task.output),
        modelsUsed: Array.from(new Set(used)),
        ...(failedOver.length ? { fallbackLog: failedOver.slice(0, 8).map((a) => `${a.model}: ${a.error ?? "failed"}`) } : {}),
      };
    }
    const finishing = result.status !== "working";
    await db
      .from("tasks")
      .update({ status: result.status, output: result.output ?? task.output, finished_at: finishing && result.status !== "queued" ? new Date().toISOString() : null })
      .eq("id", taskId);
    await refreshProjectStatus(db, task.projectId);
    return { status: result.status, poll: result.poll };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const chainAttempts = err && typeof err === "object" && "attempts" in err && Array.isArray((err as { attempts?: unknown }).attempts)
      ? (err as { attempts: Attempt[] }).attempts : attempts;
    await db.from("tasks").update({
      status: "failed", error: message.slice(0, 1500), finished_at: new Date().toISOString(),
      output: { ...task.output, fallbackLog: chainAttempts.filter((a) => !a.ok).slice(0, 12).map((a) => `${a.model}: ${a.error ?? "failed"}`) },
    }).eq("id", taskId);
    if (task.kind === "video" && task.contentId) {
      const item = await loadContent(db, task.contentId);
      await db.from("content_items").update({ video: { ...(item.video as object), status: "failed", error: message.slice(0, 400) } }).eq("id", task.contentId);
    }
    await refreshProjectStatus(db, task.projectId);
    return { status: "failed", error: message };
  }
}

interface Handled {
  status: TaskStatus;
  output?: Row;
  poll?: boolean;
}

async function dispatch(db: Db, userId: string, task: Task): Promise<Handled> {
  const { project, brand } = await loadProject(db, task.projectId);
  switch (task.kind) {
    case "research": return research(db, userId, project, brand);
    case "strategy": return strategy(db, userId, project, brand);
    case "design_system": return designSystem(db, userId, project, brand);
    case "plan": return plan(db, userId, project, brand, task);
    case "copy": return copy(db, userId, project, brand, task);
    case "art_direction": return artDirection(db, userId, project, brand, task);
    case "design": return design(db, userId, project, brand, task);
    case "video": return video(db, userId, project, brand, task);
    case "review": return review(db, userId, project, brand, task);
    case "strategy_review": return strategyReview(db, userId, project, brand);
    default: throw new Error(`Unknown task kind ${task.kind}`);
  }
}

export async function refreshProjectStatus(db: Db, projectId: string) {
  const { data } = await db.from("tasks").select("status").eq("project_id", projectId);
  const statuses = ((data ?? []) as { status: string }[]).map((t) => t.status);
  const open = statuses.some((s) => ["queued", "working", "needs_compose", "revision"].includes(s));
  const failed = statuses.some((s) => s === "failed");
  await db.from("projects").update({ status: open ? "running" : failed ? "review" : "delivered" }).eq("id", projectId);
}

/* ─────────────────────────── handlers ─────────────────────────── */

async function research(db: Db, userId: string, project: Project, brand: Brand): Promise<Handled> {
  const model = await resolveModel(db, userId, "researcher");
  const warnings: string[] = [];

  let queries: string[] = [];
  try {
    queries = extractJson<{ queries: string[] }>(await text(model, P.researchQueriesPrompt(brand, project), { maxTokens: 800 })).queries ?? [];
  } catch {
    queries = [`${brand.industry} social media photography`, `${brand.industry} lifestyle ${brand.country}`];
  }

  const { items: found, report } = await searchReferencesDetailed(queries);
  if (found.length === 0) warnings.push("مفيش أي مصدر صور رجّع نتايج — التحليل البصري اعتمد على صور العميل وهوية البراند فقط.");
  for (const r of report) if (!r.ok && r.error && r.error !== "no key" && r.error !== "no token") warnings.push(`مصدر ${r.source} مارجّعش نتايج: ${r.error}`);

  const resolved = await resolveClientRefs(project.options.referenceImageUrls);
  warnings.push(...resolved.warnings);
  const clientRefs: RefImage[] = resolved.items;
  const analyse = [...clientRefs, ...found].slice(0, 10);
  const sources = Array.from(new Set([...(clientRefs.length ? ["client"] : []), ...found.map((f) => f.source)]));

  let dna: VisualDna = {};
  try {
    dna = extractJson<VisualDna>(
      await text(model, P.visualDnaPrompt(brand, project, sources.join(", ") || "brand kit only"), {
        maxTokens: 3000,
        images: analyse.map((r) => ({ url: r.thumb })),
      }),
    );
    dna.sources = sources;
  } catch (e) {
    warnings.push(`تحليل الصور فشل: ${e instanceof Error ? e.message : "unknown"}`);
  }

  let market: Row = {};
  try {
    const raw = await text(model, P.marketResearchPrompt(brand, project), { maxTokens: 5000, webSearch: true });
    market = extractJson<Row>(raw);
  } catch (e) {
    warnings.push(`بحث السوق فشل: ${e instanceof Error ? e.message : "unknown"}`);
  }

  if (analyse.length) {
    await db.from("visual_references").insert(
      analyse.map((r) => ({
        brand_id: brand.id, project_id: project.id, source: r.source,
        url: r.url, thumb_url: r.thumb, credit: r.credit, note: r.link,
      })),
    );
  }

  await db.from("projects").update({ research: market, visual_dna: dna }).eq("id", project.id);
  return { status: "delivered", output: { references: analyse.length, sources, sourceReport: report, warnings, palette: dna.palette ?? [] } };
}

async function strategy(db: Db, userId: string, project: Project, brand: Brand): Promise<Handled> {
  const model = await resolveModel(db, userId, "strategist");
  const out = extractJson<Strategy>(await text(model, P.strategyPrompt(brand, project, project.research, project.visualDna), { maxTokens: 14000 }));
  await db.from("projects").update({ strategy: out }).eq("id", project.id);
  return { status: "delivered", output: { summary: out.executiveSummary?.slice(0, 280) ?? "", pillars: out.pillars?.length ?? 0 } };
}

async function strategyReview(db: Db, userId: string, project: Project, brand: Brand): Promise<Handled> {
  const model = await resolveModel(db, userId, "reviewer");
  const out = extractJson<ReviewResult>(await text(model, P.strategyReviewPrompt(brand, project, project.strategy), { maxTokens: 2000 }));
  await db.from("projects").update({ research: { ...project.research, strategyReview: out } }).eq("id", project.id);
  return { status: out.verdict === "approve" ? "approved" : "delivered", output: out as unknown as Row };
}

async function designSystem(db: Db, userId: string, project: Project, brand: Brand): Promise<Handled> {
  const model = await resolveModel(db, userId, "art_director");
  const out = extractJson<DesignSystem>(await text(model, P.designSystemPrompt(brand, project, project.visualDna, project.strategy), { maxTokens: 2000 }));
  out.templates = (out.templates ?? []).filter((t) => TEMPLATES.includes(t));
  if (out.templates.length === 0) out.templates = ["photo-overlay", "minimal-bottom", "big-type", "split"];
  await db.from("projects").update({ design_system: out }).eq("id", project.id);
  return { status: "delivered", output: out as unknown as Row };
}

async function plan(db: Db, userId: string, project: Project, brand: Brand, task: Task): Promise<Handled> {
  const model = await resolveModel(db, userId, "strategist");
  const occasions = (project.research as Row).occasions ?? [];
  const strat = project.strategy as Strategy;
  const entries: Row[] = [];

  for (let from = 1; from <= project.durationDays; from += 30) {
    const to = Math.min(project.durationDays, from + 29);
    const out = extractJson<{ items: Row[] }>(await text(model, P.planPrompt(brand, project, strat, from, to, occasions), { maxTokens: 14000 }));
    entries.push(...(out.items ?? []));
  }
  if (entries.length === 0) throw new Error("The plan came back empty.");

  const formats = ["post", "carousel", "story", "reel", "video"];
  const rows = entries.map((e) => {
    const day = clamp(e.day, 1, project.durationDays, 1);
    const platform = (project.platforms.includes(e.platform as Platform) ? e.platform : project.platforms[0]) as string;
    return {
      id: randomUUID(), project_id: project.id, day, publish_date: addDays(project.startDate, day - 1), platform,
      format: formats.includes(String(e.format)) ? String(e.format) : "post",
      pillar: String(e.pillar ?? ""), topic: String(e.topic ?? ""), hook: String(e.hook ?? ""), cta: String(e.cta ?? ""),
      visual_direction: String(e.visualDirection ?? ""),
    };
  });
  rows.sort((a, b) => a.day - b.day);

  const { error } = await db.from("content_items").insert(rows);
  if (error) throw new Error(error.message);

  const dsTaskId = String(task.input.designSystemTaskId ?? "");
  const tasks: Row[] = [];
  for (const r of rows) {
    const isVideo = r.format === "reel" || r.format === "video";
    const copyId = randomUUID();
    const artId = randomUUID();
    const prodId = randomUUID();
    const label = `يوم ${r.day} · ${r.topic.slice(0, 48)}`;
    tasks.push({ id: copyId, project_id: project.id, content_id: r.id, agent: "copywriter", kind: "copy", title: `كتابة — ${label}`, depends_on: [] });
    if (!isVideo) tasks.push({ id: artId, project_id: project.id, content_id: r.id, agent: "art_director", kind: "art_direction", title: `اتجاه فني — ${label}`, depends_on: [copyId, dsTaskId].filter(Boolean) });
    tasks.push({
      id: prodId, project_id: project.id, content_id: r.id,
      agent: isVideo ? "video" : "designer", kind: isVideo ? "video" : "design",
      title: `${isVideo ? "فيديو" : "تصميم"} — ${label}`, depends_on: isVideo ? [copyId] : [artId],
    });
    tasks.push({ id: randomUUID(), project_id: project.id, content_id: r.id, agent: "reviewer", kind: "review", title: `مراجعة — ${label}`, depends_on: [prodId] });
  }
  for (let i = 0; i < tasks.length; i += 400) {
    const { error: terr } = await db.from("tasks").insert(tasks.slice(i, i + 400));
    if (terr) throw new Error(terr.message);
  }
  void userId;
  return { status: "delivered", output: { items: rows.length, tasks: tasks.length } };
}

async function copy(db: Db, userId: string, project: Project, brand: Brand, task: Task): Promise<Handled> {
  const item = await loadContent(db, task.contentId!);
  const model = await resolveModel(db, userId, "copywriter");
  const out = extractJson<Row>(await text(model, P.copyPrompt(brand, project, item, project.strategy, task.input.feedback as string | undefined), { maxTokens: 4000 }));
  await db
    .from("content_items")
    .update({ caption: String(out.caption ?? ""), hashtags: Array.isArray(out.hashtags) ? out.hashtags : [], status: "in_progress" })
    .eq("id", item.id);
  return { status: "delivered", output: out };
}

async function artDirection(db: Db, userId: string, project: Project, brand: Brand, task: Task): Promise<Handled> {
  const item = await loadContent(db, task.contentId!);
  const copyOut = await taskOutput(db, item.id, "copy");
  const model = await resolveModel(db, userId, "art_director");
  const ds = project.designSystem as DesignSystem;
  const copySlides = Array.isArray(copyOut.slides) ? (copyOut.slides as Row[]) : [];
  const slideCount = item.format === "carousel" ? Math.min(6, Math.max(3, copySlides.length || 4)) : 1;

  const raw = extractJson<{ slides: Row[] }>(
    await text(model, P.artDirectionPrompt(brand, project, item, copyOut, ds, project.visualDna, slideCount, task.input.feedback as string | undefined), { maxTokens: 5000 }),
  );
  const aspect = aspectFor(item);
  const { w, h } = sizeFor(aspect);
  const kit = brand.kit;
  const allowed = (ds.templates?.length ? ds.templates : TEMPLATES) as TemplateId[];

  const slides: DesignSpec[] = (raw.slides ?? []).slice(0, slideCount).map((s, i) => {
    const tone = s.textTone === "dark" ? "dark" : "light";
    const bgKind = s.background === "solid" || s.background === "gradient" ? s.background : "image";
    const tpl = allowed.includes(s.template as TemplateId) ? (s.template as TemplateId) : allowed[i % allowed.length];
    const background: DesignSpec["background"] =
      bgKind === "image" ? { type: "image", url: "" }
      : bgKind === "gradient" ? { type: "gradient", from: kit.primary, to: kit.secondary }
      : { type: "solid", color: tone === "dark" ? kit.background : kit.primary };
    return {
      template: item.format === "carousel" && i === 0 && allowed.includes("carousel-cover") ? "carousel-cover" : tpl,
      width: w, height: h,
      headline: String(s.headline ?? copyOut.headline ?? ""), subhead: String(s.subhead ?? ""), cta: String(s.cta ?? ""), badge: String(s.badge ?? ""),
      background,
      overlay: clamp(s.overlay, 0, 0.85, 0.35),
      palette: { bg: kit.background, fg: tone === "dark" ? kit.text : "#FFFFFF", accent: kit.accent, primary: kit.primary, secondary: kit.secondary },
      style: {
        radius: ds.cornerStyle === "sharp" ? 0 : ds.cornerStyle === "round" ? 56 : 24,
        frame: ds.frame ?? "none",
        weight: clamp(ds.headlineWeight, 500, 900, 800),
        upper: ds.headlineCase === "upper",
      },
      fonts: { heading: kit.headingFont, body: kit.bodyFont },
      align: s.align === "center" || s.align === "end" ? s.align : "start",
      direction: brand.language === "ar" ? "rtl" : "ltr",
      logoUrl: tone === "light" ? kit.logoOnDarkUrl || kit.logoUrl : kit.logoUrl,
      logoPlacement: ds.logoPlacement ?? "top-end",
    };
  });
  if (slides.length === 0) throw new Error("Art director returned no slides.");

  const pack: DesignPack = { slides, imagePrompts: (raw.slides ?? []).slice(0, slideCount).map((s) => String(s.imagePrompt ?? "")) };
  await db.from("content_items").update({ design_spec: pack }).eq("id", item.id);
  return { status: "delivered", output: { slides: slides.length, templates: slides.map((s) => s.template) } };
}

async function design(db: Db, userId: string, project: Project, brand: Brand, task: Task): Promise<Handled> {
  const item = await loadContent(db, task.contentId!);
  const pack = item.designSpec as DesignPack;
  if (!pack?.slides?.length) throw new Error("No art direction found for this item.");
  const model = await resolveModel(db, userId, "designer");
  const aspect = aspectFor(item);
  const ds = project.designSystem as DesignSystem;
  const dna = project.visualDna;

  const { data: refRows } = await db.from("visual_references").select("thumb_url, url").eq("project_id", project.id).limit(3);
  const references: ImageInput[] = ((refRows ?? []) as { thumb_url?: string; url: string }[]).map((r) => ({ url: r.thumb_url || r.url }));

  const warnings: string[] = [];
  const rawUrls: string[] = [];
  let fallback = false;

  const slides = await Promise.all(
    pack.slides.map(async (slide, i) => {
      if (slide.background.type !== "image") return slide;
      const prompt = [
        pack.imagePrompts[i],
        dna.imagePromptStyle,
        ds.photoTreatment ? `Photo treatment: ${ds.photoTreatment}.` : "",
        `Composition: leave clean, uncluttered negative space where the ${slide.align === "center" ? "centred" : slide.align === "end" ? "end-side" : "start-side"} headline will sit.`,
        "Photorealistic, professional commercial quality, natural anatomy, correct hands, no distorted objects. Absolutely no text, letters, numbers, logos, watermarks or UI elements.",
        dna.avoid?.length ? `Avoid: ${dna.avoid.join(", ")}.` : "",
      ].filter(Boolean).join(" ");
      try {
        const r = await generateImageChain(model, { prompt, aspect, references });
        note(r.attempts);
        const img = r.value;
        const url = await uploadBytes(db, userId, Buffer.from(img.base64, "base64"), img.mime, "raw");
        rawUrls.push(url);
        return { ...slide, background: { type: "image", url } as DesignSpec["background"] };
      } catch (e) {
        fallback = true;
        warnings.push(`slide ${i + 1}: ${e instanceof Error ? e.message : "image failed"}`);
        return { ...slide, background: { type: "gradient", from: brand.kit.primary, to: brand.kit.secondary } as DesignSpec["background"], overlay: 0 };
      }
    }),
  );

  await db.from("content_items").update({ design_spec: { ...pack, slides, fallback }, raw_image_urls: rawUrls, image_urls: [] }).eq("id", item.id);
  return { status: "needs_compose", output: { slides: slides.length, rawImages: rawUrls.length, fallback, warnings } };
}

async function video(db: Db, userId: string, project: Project, brand: Brand, task: Task): Promise<Handled> {
  const item = await loadContent(db, task.contentId!);
  const videoModel = await resolveModel(db, userId, "video");

  // Phase 2 — poll an existing job.
  if (typeof task.output.operation === "string") {
    const poll = await pollVideo(task.output.operation);
    if (!poll.done) return { status: "working", poll: true, output: task.output };
    if (poll.error) {
      // A provider can accept a video job and fail later while rendering. In that case,
      // skip the provider that owns the failed operation and start the next configured model.
      const [failedProvider, failedModel] = task.output.operation.split("|");
      const remaining = videoModel.filter((m) => !(m.provider === failedProvider && m.model === failedModel));
      if (!remaining.length || typeof task.output.prompt !== "string") throw new Error(poll.error);
      const restarted = await startVideoChain(remaining, { prompt: task.output.prompt, aspect: "9:16", seconds: 8 });
      note(restarted.attempts);
      const operation = restarted.value;
      await db.from("content_items").update({
        video: { ...(item.video as object), status: "generating", provider: restarted.used.provider, operation, prompt: task.output.prompt },
      }).eq("id", item.id);
      return { status: "working", poll: true, output: { ...task.output, operation, fallbackFrom: `${failedProvider}:${failedModel}` } };
    }
    const url = poll.url ?? (await uploadBytes(db, userId, poll.bytes!, poll.mime ?? "video/mp4", "video"));
    await db.from("content_items").update({ video: { ...(item.video as object), status: "ready", url }, status: "in_progress" }).eq("id", item.id);
    return { status: "delivered", output: { ...task.output, url } };
  }

  // Phase 1 — write the prompt and start the job.
  const copyOut = await taskOutput(db, item.id, "copy");
  const promptModel = await resolveModel(db, userId, "art_director");
  const { prompt } = extractJson<{ prompt: string }>(await text(promptModel, P.videoPrompt(brand, project, item, copyOut, project.visualDna), { maxTokens: 1200 }));
  const started = await startVideoChain(videoModel, { prompt, aspect: "9:16", seconds: 8 });
  note(started.attempts);
  const operation = started.value;
  const videoProvider = started.used.provider;
  await db
    .from("content_items")
    .update({
      video: {
        status: "generating", provider: videoProvider, operation, prompt,
        script: String(copyOut.script ?? ""), shots: Array.isArray(copyOut.shots) ? copyOut.shots : [],
      },
    })
    .eq("id", item.id);
  return { status: "working", poll: true, output: { operation, prompt } };
}

async function review(db: Db, userId: string, project: Project, brand: Brand, task: Task): Promise<Handled> {
  const item = await loadContent(db, task.contentId!);
  const model = await resolveModel(db, userId, "reviewer");
  const isVideo = item.format === "reel" || item.format === "video";
  const images = (item.imageUrls ?? []).slice(0, 6).map((url) => ({ url }));
  const out = extractJson<ReviewResult>(
    await text(model, P.reviewPrompt(brand, project, item, project.visualDna, project.designSystem, images.length > 0, isVideo), { maxTokens: 2500, images }),
  );
  out.score = clamp(out.score, 0, 100, 0);
  const prevRevisions = Number((item.review as { revisions?: number }).revisions ?? 0);

  if (out.verdict === "approve" && out.score >= 80) {
    await db.from("content_items").update({ review: { ...out, revisions: prevRevisions }, status: "approved" }).eq("id", item.id);
    await db.from("tasks").update({ status: "approved" }).eq("content_id", item.id).neq("id", task.id).in("status", ["delivered"]);
    return { status: "approved", output: out as unknown as Row };
  }

  if (prevRevisions >= MAX_AUTO_REVISIONS) {
    await db.from("content_items").update({ review: { ...out, revisions: prevRevisions }, status: "needs_changes" }).eq("id", item.id);
    return { status: "delivered", output: { ...out, escalated: true } as unknown as Row };
  }

  // Send it back: re-queue the chain from the stage that needs fixing, with the reviewer's notes.
  const chain: Task["kind"][] = isVideo
    ? out.target === "copy" ? ["copy", "video"] : ["video"]
    : out.target === "copy" ? ["copy", "art_direction", "design"] : ["art_direction", "design"];
  const feedback = [...(out.issues ?? []), ...(out.fixes ?? [])].join(" | ");
  for (const [i, kind] of chain.entries()) {
    await db
      .from("tasks")
      .update({
        status: "queued", finished_at: null,
        ...(i === 0 ? { input: { feedback } } : {}),
        ...(kind === "video" || kind === "design" ? { output: {} } : {}),
      })
      .eq("content_id", item.id)
      .eq("kind", kind);
  }
  await db.from("content_items").update({ review: { ...out, revisions: prevRevisions + 1 }, status: "in_progress" }).eq("id", item.id);
  return { status: "queued", output: out as unknown as Row };
}
