import type { AgentId, TaskKind, TaskStatus } from "@/lib/agency/types";
import type { BadgeVariant } from "@/components/ui/badge";

export const STATUS_AR: Record<TaskStatus, string> = {
  queued: "في الانتظار",
  working: "بيشتغل",
  needs_compose: "بيركّب التصميم",
  delivered: "اتسلّم",
  approved: "اتوافق عليه",
  revision: "تعديل",
  failed: "فشل",
};

export const STATUS_VARIANT: Record<TaskStatus, BadgeVariant> = {
  queued: "neutral",
  working: "info",
  needs_compose: "purple",
  delivered: "warning",
  approved: "success",
  revision: "pink",
  failed: "danger",
};

export const KIND_AR: Record<TaskKind, string> = {
  research: "بحث",
  strategy: "استراتيجية",
  design_system: "نظام التصميم",
  plan: "الخطة",
  copy: "كتابة",
  art_direction: "اتجاه فني",
  design: "تصميم",
  video: "فيديو",
  review: "مراجعة",
  strategy_review: "مراجعة الاستراتيجية",
};

export const AGENT_GLOW: Record<AgentId, string> = {
  manager: "rgba(124,58,237,.6)",
  researcher: "rgba(14,165,233,.6)",
  strategist: "rgba(245,158,11,.55)",
  copywriter: "rgba(236,72,153,.6)",
  art_director: "rgba(249,115,22,.6)",
  designer: "rgba(16,185,129,.6)",
  video: "rgba(239,68,68,.6)",
  reviewer: "rgba(148,163,184,.6)",
};
