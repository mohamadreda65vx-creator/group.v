import type {
  Brand, BrandAccount, BrandKit, ContentItem, Platform, Project, Task,
} from "@/lib/agency/types";
import { emptyKit } from "@/lib/agency/types";

type Row = Record<string, unknown>;
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown, d = 0) => (typeof v === "number" ? v : Number(v ?? d) || d);
const arr = <T = string>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const obj = (v: unknown): Row => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {});

export function brandFromRow(row: Row): Brand {
  const profile = obj(row.profile);
  const kit = { ...emptyKit, ...(obj(profile.kit) as Partial<BrandKit>) };
  return {
    id: str(row.id),
    name: str(row.name),
    nameAr: str(profile.nameAr, str(row.name)),
    industry: str(row.business_category),
    country: str(row.country),
    city: str(row.target_city_region),
    language: str(row.language, "ar") === "en" ? "en" : "ar",
    dialect: str(row.dialect),
    tone: str(row.tone),
    description: str(row.brand_guidelines),
    audience: str(profile.audience),
    services: arr(profile.services),
    competitors: arr(profile.competitors),
    objectives: arr(profile.objectives),
    restricted: str(profile.restricted),
    website: str(profile.website),
    accounts: arr<BrandAccount>(profile.accounts),
    kit,
    updatedAt: str(row.updated_at),
  };
}

export function brandToRow(brand: Partial<Brand> & { name: string }) {
  return {
    name: brand.name,
    business_category: brand.industry ?? "",
    country: brand.country ?? "",
    target_city_region: brand.city || null,
    language: brand.language ?? "ar",
    dialect: brand.dialect || null,
    tone: brand.tone || null,
    brand_guidelines: brand.description || null,
    profile: {
      nameAr: brand.nameAr ?? brand.name,
      audience: brand.audience ?? "",
      services: brand.services ?? [],
      competitors: brand.competitors ?? [],
      objectives: brand.objectives ?? [],
      restricted: brand.restricted ?? "",
      website: brand.website ?? "",
      accounts: brand.accounts ?? [],
      kit: { ...emptyKit, ...(brand.kit ?? {}) },
    },
  };
}

export function projectFromRow(row: Row): Project {
  const options = obj(row.options);
  return {
    id: str(row.id),
    brandId: str(row.brand_id),
    title: str(row.title),
    brief: str(row.brief),
    goals: str(row.goals),
    durationDays: num(row.duration_days, 30),
    startDate: str(row.start_date),
    platforms: arr<Platform>(row.platforms),
    accounts: arr<BrandAccount>(row.accounts),
    options: {
      videosPerWeek: num(options.videosPerWeek, 2),
      postsPerWeek: num(options.postsPerWeek, 4),
      storiesPerWeek: num(options.storiesPerWeek, 3),
      referenceImageUrls: arr(options.referenceImageUrls),
    },
    status: str(row.status, "draft"),
    research: obj(row.research),
    visualDna: obj(row.visual_dna),
    strategy: obj(row.strategy) as Project["strategy"],
    designSystem: obj(row.design_system) as Project["designSystem"],
    createdAt: str(row.created_at),
  };
}

export function taskFromRow(row: Row): Task {
  return {
    id: str(row.id),
    projectId: str(row.project_id),
    contentId: (row.content_id as string | null) ?? null,
    agent: str(row.agent) as Task["agent"],
    kind: str(row.kind) as Task["kind"],
    title: str(row.title),
    status: str(row.status, "queued") as Task["status"],
    dependsOn: arr(row.depends_on),
    input: obj(row.input),
    output: obj(row.output),
    error: (row.error as string | null) ?? null,
    attempts: num(row.attempts),
    createdAt: str(row.created_at),
    startedAt: (row.started_at as string | null) ?? null,
    finishedAt: (row.finished_at as string | null) ?? null,
  };
}

export function contentFromRow(row: Row): ContentItem {
  return {
    id: str(row.id),
    projectId: str(row.project_id),
    day: num(row.day),
    publishDate: (row.publish_date as string | null) ?? null,
    platform: str(row.platform, "instagram") as Platform,
    format: str(row.format, "post") as ContentItem["format"],
    pillar: str(row.pillar),
    topic: str(row.topic),
    hook: str(row.hook),
    cta: str(row.cta),
    visualDirection: str(row.visual_direction),
    caption: str(row.caption),
    hashtags: arr(row.hashtags),
    designSpec: obj(row.design_spec) as ContentItem["designSpec"],
    imageUrls: arr(row.image_urls),
    rawImageUrls: arr(row.raw_image_urls),
    video: obj(row.video) as ContentItem["video"],
    review: obj(row.review) as ContentItem["review"],
    status: str(row.status, "planned"),
  };
}
