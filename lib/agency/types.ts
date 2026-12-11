export type AgentId =
  | "manager"
  | "strategist"
  | "researcher"
  | "copywriter"
  | "art_director"
  | "designer"
  | "video"
  | "reviewer";

export type TaskKind =
  | "research"
  | "strategy"
  | "design_system"
  | "plan"
  | "copy"
  | "art_direction"
  | "design"
  | "video"
  | "review"
  | "strategy_review";

export type TaskStatus =
  | "queued"
  | "working"
  | "needs_compose"
  | "delivered"
  | "approved"
  | "revision"
  | "failed";

export type Platform = "instagram" | "facebook" | "tiktok" | "linkedin" | "x" | "youtube" | "snapchat";
export type ContentFormat = "post" | "carousel" | "story" | "reel" | "video";

export interface BrandKit {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
  headingFont: string;
  bodyFont: string;
  logoUrl: string;
  logoOnDarkUrl: string;
  styleNotes: string; // free text: what the brand's visual world feels like
  dos: string;
  donts: string;
}

export interface BrandAccount {
  platform: string;
  handle: string;
  url: string;
}

export interface Brand {
  id: string;
  name: string;
  nameAr: string;
  industry: string;
  country: string;
  city: string;
  language: "ar" | "en";
  dialect: string;
  tone: string;
  description: string;
  audience: string;
  services: string[];
  competitors: string[];
  objectives: string[];
  restricted: string;
  website: string;
  accounts: BrandAccount[];
  kit: BrandKit;
  updatedAt: string;
}

export const emptyKit: BrandKit = {
  primary: "#7C3AED",
  secondary: "#111827",
  accent: "#F59E0B",
  background: "#FFFFFF",
  text: "#111827",
  headingFont: "Cairo",
  bodyFont: "Tajawal",
  logoUrl: "",
  logoOnDarkUrl: "",
  styleNotes: "",
  dos: "",
  donts: "",
};

export interface Project {
  id: string;
  brandId: string;
  title: string;
  brief: string;
  goals: string;
  durationDays: number;
  startDate: string;
  platforms: Platform[];
  accounts: BrandAccount[];
  options: { videosPerWeek: number; postsPerWeek: number; storiesPerWeek: number; referenceImageUrls: string[] };
  status: string;
  research: Record<string, unknown>;
  visualDna: VisualDna;
  strategy: Strategy | Record<string, never>;
  designSystem: DesignSystem | Record<string, never>;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  contentId: string | null;
  agent: AgentId;
  kind: TaskKind;
  title: string;
  status: TaskStatus;
  dependsOn: string[];
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  error: string | null;
  attempts: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface ContentItem {
  id: string;
  projectId: string;
  day: number;
  publishDate: string | null;
  platform: Platform;
  format: ContentFormat;
  pillar: string;
  topic: string;
  hook: string;
  cta: string;
  visualDirection: string;
  caption: string;
  hashtags: string[];
  designSpec: DesignPack | Record<string, never>;
  imageUrls: string[];
  rawImageUrls: string[];
  video: VideoState | Record<string, never>;
  review: ReviewResult | Record<string, never>;
  status: string;
}

export interface VideoState {
  status: "idle" | "generating" | "ready" | "failed";
  provider?: string;
  operation?: string;
  url?: string;
  script?: string;
  shots?: { n: number; seconds: number; visual: string; voiceover?: string; onScreenText?: string }[];
  prompt?: string;
  error?: string;
}

export interface ReviewResult {
  score: number;
  verdict: "approve" | "revise";
  issues: string[];
  fixes: string[];
  target?: "copy" | "design" | "video" | "plan";
}

export interface VisualDna {
  summary?: string;
  palette?: string[];
  composition?: string[];
  lighting?: string[];
  mood?: string[];
  typographyMood?: string;
  photographyStyle?: string;
  avoid?: string[];
  imagePromptStyle?: string; // a reusable style sentence appended to every image prompt
  sources?: string[];
}

export interface DesignSystem {
  grid: string;
  cornerStyle: "sharp" | "soft" | "round";
  frame: "none" | "thin" | "thick" | "corner-marks";
  shapeLanguage: string;
  photoTreatment: string;
  headlineWeight: number;
  headlineCase: "normal" | "upper";
  accentUse: string;
  logoPlacement: "top-start" | "top-end" | "bottom-start" | "bottom-end" | "bottom-center";
  templates: TemplateId[];
  notes: string;
}

export type TemplateId =
  | "photo-overlay"
  | "split"
  | "quote-card"
  | "offer-badge"
  | "minimal-bottom"
  | "big-type"
  | "frame-photo"
  | "carousel-cover";

export interface DesignPack {
  slides: DesignSpec[];
  imagePrompts: string[];
  fallback?: boolean;
}

export interface DesignSpec {
  template: TemplateId;
  width: number;
  height: number;
  headline: string;
  subhead?: string;
  cta?: string;
  badge?: string;
  background: { type: "image"; url: string } | { type: "solid"; color: string } | { type: "gradient"; from: string; to: string };
  overlay: number; // 0..1 dark overlay on the photo for legibility
  palette: { bg: string; fg: string; accent: string; primary: string; secondary: string };
  style: { radius: number; frame: DesignSystem["frame"]; weight: number; upper: boolean };
  fonts: { heading: string; body: string };
  align: "start" | "center" | "end";
  direction: "rtl" | "ltr";
  logoUrl?: string;
  logoPlacement: DesignSystem["logoPlacement"];
}

export interface Strategy {
  executiveSummary: string;
  positioning: string;
  uniqueValue: string;
  audiencePersonas: { name: string; description: string; painPoints: string[]; motivations: string[]; channels: string[] }[];
  competitors: { name: string; strengths: string; weaknesses: string; opportunity: string }[];
  swot: { strengths: string[]; weaknesses: string[]; opportunities: string[]; threats: string[] };
  pillars: { name: string; share: number; description: string; examples: string[] }[];
  voice: { personality: string; do: string[]; dont: string[]; sampleLines: string[] };
  channelPlan: { platform: string; role: string; frequency: string; formats: string[] }[];
  funnel: { stage: string; goal: string; content: string }[];
  kpis: { name: string; target: string; howToMeasure: string }[];
  roadmap: { phase: string; days: string; focus: string }[];
  risks: { risk: string; mitigation: string }[];
  adsAdvice: string;
}

export interface AgentProfile {
  id: AgentId;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  skills: string[];
  capability: ("text" | "vision" | "image" | "video")[];
  envKey: string;
  defaultModel: string;
  look: { skin: string; hair: string; hairStyle: "short" | "long" | "bun" | "cap" | "curly" | "bald"; shirt: string; accent: string; glasses?: boolean; beard?: boolean };
}
