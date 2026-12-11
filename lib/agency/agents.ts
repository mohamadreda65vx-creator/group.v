import type { AgentId, AgentProfile } from "@/lib/agency/types";

/**
 * The team. Each employee has one job and one model. The model is read from env (MODEL_*)
 * or from the per-user override saved in Settings → Models, so you can swap models without code changes.
 */
export const AGENTS: AgentProfile[] = [
  {
    id: "manager",
    nameAr: "سلمى",
    nameEn: "Salma",
    roleAr: "مديرة الحساب",
    roleEn: "Account Manager",
    skills: ["تقسيم المهام", "متابعة التسليم", "ملخص العميل"],
    capability: ["text"],
    envKey: "MODEL_MANAGER",
    defaultModel: "anthropic:claude-sonnet-5-5",
    look: { skin: "#E8B894", hair: "#2B1B14", hairStyle: "long", shirt: "#7C3AED", accent: "#C4B5FD" },
  },
  {
    id: "researcher",
    nameAr: "ياسمين",
    nameEn: "Yasmine",
    roleAr: "باحثة الإلهام البصري",
    roleEn: "Visual Researcher",
    skills: ["بحث بصري من مصادر متعددة", "تحليل الألوان والتكوين", "رصد المنافسين"],
    capability: ["text", "vision"],
    envKey: "MODEL_RESEARCHER",
    defaultModel: "anthropic:claude-sonnet-5-5",
    look: { skin: "#D9A47C", hair: "#1B1B1B", hairStyle: "bun", shirt: "#0EA5E9", accent: "#7DD3FC", glasses: true },
  },
  {
    id: "strategist",
    nameAr: "كريم",
    nameEn: "Karim",
    roleAr: "الاستراتيجي",
    roleEn: "Strategist",
    skills: ["الاستراتيجية", "الخطة الشهرية", "تحليل السوق", "ملف الاستراتيجية PDF"],
    capability: ["text"],
    envKey: "MODEL_STRATEGIST",
    defaultModel: "anthropic:claude-opus-5-5",
    look: { skin: "#C98F64", hair: "#1A1410", hairStyle: "short", shirt: "#111827", accent: "#F59E0B", beard: true },
  },
  {
    id: "copywriter",
    nameAr: "منى",
    nameEn: "Mona",
    roleAr: "كاتبة المحتوى",
    roleEn: "Copywriter",
    skills: ["الكابشن", "الهوكات", "لهجة البراند", "سكريبت الفيديو"],
    capability: ["text"],
    envKey: "MODEL_COPYWRITER",
    defaultModel: "anthropic:claude-sonnet-5-5",
    look: { skin: "#F0C4A0", hair: "#5A3825", hairStyle: "curly", shirt: "#EC4899", accent: "#F9A8D4" },
  },
  {
    id: "art_director",
    nameAr: "عمر",
    nameEn: "Omar",
    roleAr: "مدير الفن",
    roleEn: "Art Director",
    skills: ["نظام التصميم لكل براند", "اتجاه بصري", "اختيار القوالب"],
    capability: ["text", "vision"],
    envKey: "MODEL_ART_DIRECTOR",
    defaultModel: "anthropic:claude-sonnet-5-5",
    look: { skin: "#E1AE86", hair: "#222", hairStyle: "cap", shirt: "#F97316", accent: "#FDBA74" },
  },
  {
    id: "designer",
    nameAr: "ليلى",
    nameEn: "Layla",
    roleAr: "المصممة",
    roleEn: "Designer",
    skills: ["توليد الصور", "تركيب التصميم", "لوجو وخطوط البراند"],
    capability: ["image"],
    envKey: "MODEL_DESIGNER_IMAGE",
    defaultModel: "google:gemini-2.5-flash-image",
    look: { skin: "#EBC09D", hair: "#7A2E1D", hairStyle: "long", shirt: "#10B981", accent: "#6EE7B7" },
  },
  {
    id: "video",
    nameAr: "آدم",
    nameEn: "Adam",
    roleAr: "منتج الفيديو",
    roleEn: "Video Producer",
    skills: ["ريلز", "قصص", "شوت ليست", "توليد الفيديو"],
    capability: ["video"],
    envKey: "MODEL_VIDEO",
    defaultModel: "google:veo-3.0-generate-001",
    look: { skin: "#BF8A62", hair: "#111", hairStyle: "short", shirt: "#EF4444", accent: "#FCA5A5", glasses: true },
  },
  {
    id: "reviewer",
    nameAr: "هدى",
    nameEn: "Huda",
    roleAr: "المراجِعة (جودة)",
    roleEn: "QC Reviewer",
    skills: ["مراجعة التصميم بالنظر", "مطابقة الهوية", "أخطاء الكتابة", "قرار الموافقة"],
    capability: ["text", "vision"],
    envKey: "MODEL_REVIEWER",
    defaultModel: "anthropic:claude-opus-5-5",
    look: { skin: "#DDAA82", hair: "#3B2A20", hairStyle: "bun", shirt: "#475569", accent: "#CBD5E1", glasses: true },
  },
];

export const AGENT_BY_ID = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<AgentId, AgentProfile>;

export function envModelFor(agent: AgentProfile): string {
  return process.env[agent.envKey] || agent.defaultModel;
}

/**
 * Safety-net models used after the employee's own list, only for providers that actually have a key.
 * Override per capability from env as a comma-separated list, e.g. FALLBACK_TEXT_MODELS="openai:gpt-4.1,openrouter:anthropic/claude-sonnet-4.5".
 */
const AUTO_DEFAULTS: Record<"text" | "image" | "video", string> = {
  text: "anthropic:claude-sonnet-5-5,openai:gpt-4.1,google:gemini-2.5-flash,openrouter:anthropic/claude-sonnet-4.5",
  image: "google:gemini-2.5-flash-image,openai:gpt-image-1,openrouter:google/gemini-2.5-flash-image-preview,fal:fal-ai/flux/dev",
  video: "google:veo-3.0-generate-001,google:veo-3.0-fast-generate-001",
};

export function agentKind(agent: AgentProfile): "text" | "image" | "video" {
  return agent.capability.includes("video") ? "video" : agent.capability.includes("image") ? "image" : "text";
}

export function autoFallbackModels(agent: AgentProfile): string[] {
  const kind = agentKind(agent);
  const envName = kind === "text" ? "FALLBACK_TEXT_MODELS" : kind === "image" ? "FALLBACK_IMAGE_MODELS" : "FALLBACK_VIDEO_MODELS";
  return (process.env[envName] || AUTO_DEFAULTS[kind]).split(",").map((m) => m.trim()).filter(Boolean);
}

/** Primary first, then the employee's own fallbacks, then the env default, then (optionally) the auto safety net. Deduped. */
export function buildModelChain(agent: AgentProfile, setting: { model?: string | null; fallbacks?: string[] | null; autoFallback?: boolean | null }): string[] {
  const list = [
    setting.model || envModelFor(agent),
    ...(setting.fallbacks ?? []),
    envModelFor(agent),
    ...(setting.autoFallback === false ? [] : autoFallbackModels(agent)),
  ];
  return Array.from(new Set(list.map((m) => m.trim()).filter(Boolean)));
}
