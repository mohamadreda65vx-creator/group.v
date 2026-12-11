import type { Brand, ContentItem, DesignSystem, Project, Strategy, VisualDna } from "@/lib/agency/types";

export function languageRule(brand: Brand): string {
  if (brand.language === "ar") {
    const dialect = brand.dialect || "اللهجة المصرية البسيطة";
    return `Write every piece of audience-facing text in Arabic using this dialect/register: ${dialect}. It must sound like a real local marketer, not a translation. Keep brand names, handles and hashtags as the brand uses them. Never use English filler.`;
  }
  return "Write all audience-facing text in clear, natural English with the brand's tone.";
}

export function brandContext(brand: Brand, project: Project): string {
  const k = brand.kit;
  return [
    `BRAND: ${brand.name}${brand.nameAr && brand.nameAr !== brand.name ? ` / ${brand.nameAr}` : ""}`,
    `Industry: ${brand.industry || "n/a"} | Market: ${[brand.city, brand.country].filter(Boolean).join(", ") || "n/a"}`,
    `What they are / guidelines: ${brand.description || "n/a"}`,
    `Services/products: ${brand.services.join("، ") || "n/a"}`,
    `Target audience: ${brand.audience || "n/a"}`,
    `Business objectives: ${brand.objectives.join("، ") || "n/a"}`,
    `Known competitors: ${brand.competitors.join("، ") || "n/a"}`,
    `Tone of voice: ${brand.tone || "n/a"}`,
    `Restricted topics / red lines: ${brand.restricted || "none stated"}`,
    `Website: ${brand.website || "n/a"} | Accounts: ${[...brand.accounts, ...project.accounts].map((a) => `${a.platform}:${a.handle || a.url}`).join(" ; ") || "n/a"}`,
    `Brand kit → primary ${k.primary}, secondary ${k.secondary}, accent ${k.accent}, background ${k.background}, text ${k.text}; heading font ${k.headingFont}, body font ${k.bodyFont}.`,
    `Visual style notes: ${k.styleNotes || "n/a"} | Do: ${k.dos || "n/a"} | Don't: ${k.donts || "n/a"}`,
    ``,
    `CLIENT BRIEF: ${project.brief}`,
    `CLIENT GOALS: ${project.goals || "n/a"}`,
    `PLAN LENGTH: ${project.durationDays} days starting ${project.startDate}. Platforms: ${project.platforms.join(", ")}.`,
    `Weekly volume wanted → posts/designs ${project.options.postsPerWeek}, videos/reels ${project.options.videosPerWeek}, stories ${project.options.storiesPerWeek}.`,
  ].join("\n");
}

export const JSON_ONLY = "Reply with ONE valid JSON value only. No markdown fences, no commentary before or after.";

/* ─────────── Researcher ─────────── */

export function researchQueriesPrompt(brand: Brand, project: Project) {
  return {
    system: "You are a senior visual researcher at a top creative agency. You find inspiration the way an art team does: specific, varied, and never generic stock cliches.",
    prompt: `${brandContext(brand, project)}

Produce search queries (ENGLISH, 3-7 words each, concrete and visual) to find reference photography and art direction for this brand's social content. Mix: product/service close-ups, lifestyle/people in a ${brand.country || "local"} context, textures and flat-lays, mood/lighting references, and the visual language of the best brands in this industry.
${JSON_ONLY}
{"queries": ["..."]}   // exactly 5 queries`,
  };
}

export function visualDnaPrompt(brand: Brand, project: Project, sourceNotes: string) {
  return {
    system: "You are an art director analysing reference images to extract a reusable visual language for a brand. Be specific and opinionated; avoid vague words like 'modern' or 'clean' without saying what makes it so.",
    prompt: `${brandContext(brand, project)}

You are looking at reference images gathered from several sources (${sourceNotes}). Extract the visual DNA to guide every design and video for this brand. Stay consistent with the brand kit colors; use references for composition, light, texture, styling and mood.
${JSON_ONLY}
{
 "summary": "2-3 sentences describing the visual world",
 "palette": ["#hex", "... 5-6 colors that harmonise with the brand kit"],
 "composition": ["rules like 'subject offset to the third, 30% negative space on the text side'"],
 "lighting": ["..."],
 "mood": ["..."],
 "typographyMood": "how type should feel and be set",
 "photographyStyle": "lens, angle, depth of field, color grade, styling",
 "avoid": ["things that would look off-brand or cheap"],
 "imagePromptStyle": "ONE reusable English sentence appended to every image-generation prompt so all visuals share a look"
}`,
  };
}

export function marketResearchPrompt(brand: Brand, project: Project) {
  return {
    system: "You are a market researcher. Use web search to ground claims. Prefer local-market facts for the brand's country/city. If you cannot verify something, say so instead of guessing.",
    prompt: `${brandContext(brand, project)}

Research: (1) 3-5 real direct/indirect competitors in this market, their positioning and how they use social media, (2) audience behaviour on social in this market, (3) current content trends relevant to this industry, (4) seasonal dates/occasions in the next ${project.durationDays} days from ${project.startDate} that matter locally (holidays, shopping seasons, school/exam periods, weather).
${JSON_ONLY}
{"competitors":[{"name":"","positioning":"","socialPresence":"","gap":""}],"audienceBehaviour":"","trends":["..."],"occasions":[{"date":"YYYY-MM-DD or range","name":"","relevance":""}],"caveats":["what could not be verified"]}`,
  };
}

/* ─────────── Strategist ─────────── */

export function strategyPrompt(brand: Brand, project: Project, research: unknown, dna: VisualDna) {
  return {
    system: `You are the head of strategy at a leading social-media agency. You write strategies that a client can sign and a team can execute: specific, measurable, locally relevant, no filler. ${languageRule(brand)}`,
    prompt: `${brandContext(brand, project)}

MARKET RESEARCH (may be partial): ${JSON.stringify(research)}
VISUAL DNA: ${JSON.stringify(dna)}

Write the full social-media strategy document for this client. Be concrete: real audience segments, real pillars with % of content, a funnel mapped to content types, KPIs with numeric targets realistic for this market and budget level, and a ${project.durationDays}-day roadmap in phases.
${JSON_ONLY}
{
 "executiveSummary": "",
 "positioning": "",
 "uniqueValue": "",
 "audiencePersonas": [{"name":"","description":"","painPoints":[""],"motivations":[""],"channels":[""]}],
 "competitors": [{"name":"","strengths":"","weaknesses":"","opportunity":""}],
 "swot": {"strengths":[""],"weaknesses":[""],"opportunities":[""],"threats":[""]},
 "pillars": [{"name":"","share":25,"description":"","examples":[""]}],
 "voice": {"personality":"","do":[""],"dont":[""],"sampleLines":[""]},
 "channelPlan": [{"platform":"","role":"","frequency":"","formats":[""]}],
 "funnel": [{"stage":"Awareness|Consideration|Conversion|Loyalty","goal":"","content":""}],
 "kpis": [{"name":"","target":"","howToMeasure":""}],
 "roadmap": [{"phase":"","days":"1-7","focus":""}],
 "risks": [{"risk":"","mitigation":""}],
 "adsAdvice": ""
}
Pillar shares must add to 100.`,
  };
}

export function planPrompt(brand: Brand, project: Project, strategy: Strategy, fromDay: number, toDay: number, occasions: unknown) {
  return {
    system: `You are the strategist turning a strategy into a day-by-day content calendar that a design and video team will produce. Every entry must be distinct, concrete and executable. ${languageRule(brand)}`,
    prompt: `${brandContext(brand, project)}

STRATEGY PILLARS: ${JSON.stringify(strategy.pillars)}
FUNNEL: ${JSON.stringify(strategy.funnel)}
ROADMAP: ${JSON.stringify(strategy.roadmap)}
OCCASIONS/DATES TO USE WHEN RELEVANT: ${JSON.stringify(occasions)}

Create calendar entries for days ${fromDay} to ${toDay} (day 1 = ${project.startDate}). Respect weekly volumes (posts ${project.options.postsPerWeek}, videos ${project.options.videosPerWeek}, stories ${project.options.storiesPerWeek} per 7 days — carousels count as posts). At most 1 main item per day except stories which may share a day. Vary formats and pillars; no two consecutive days with the same topic angle. Use only these platforms: ${project.platforms.join(", ")}.
Allowed formats: post | carousel | story | reel | video.
${JSON_ONLY}
{"items":[{"day":1,"platform":"instagram","format":"post","pillar":"","topic":"","hook":"first line that stops the scroll","cta":"","visualDirection":"what we see, in one concrete sentence an art director could shoot/design"}]}`,
  };
}

/* ─────────── Copywriter ─────────── */

export function copyPrompt(brand: Brand, project: Project, item: ContentItem, strategy: Strategy | Record<string, never>, feedback?: string) {
  const isVideo = item.format === "reel" || item.format === "video";
  return {
    system: `You are a top social-media copywriter in this brand's market. You write like a person, not like an ad. ${languageRule(brand)}`,
    prompt: `${brandContext(brand, project)}

VOICE GUIDE: ${JSON.stringify((strategy as Strategy).voice ?? {})}
ENTRY → day ${item.day} · ${item.platform} · ${item.format} · pillar "${item.pillar}"
Topic: ${item.topic}
Hook idea: ${item.hook}
CTA idea: ${item.cta}
Visual direction: ${item.visualDirection}
${feedback ? `\nREVIEWER FEEDBACK TO FIX: ${feedback}\n` : ""}
Write the final copy. Rules: caption fits the platform (Instagram: strong first line, 80-220 words max, line breaks); 5-10 relevant hashtags mixing broad+local+brand; text ON the design must be very short (headline ≤ 8 words, subhead ≤ 14 words) and must not repeat the caption.
${isVideo ? "This is a video: also write a voice-over/on-screen script with 3-6 shots, total 15-30 seconds, hook in the first 2 seconds." : item.format === "carousel" ? "This is a carousel: provide 4-6 slides (cover + content + final CTA slide), each with its own headline and subhead." : ""}
${JSON_ONLY}
{"caption":"","hashtags":["#..."],"headline":"","subhead":"","cta":"","badge":"",
 "slides":[{"headline":"","subhead":""}],
 "script":"", "shots":[{"n":1,"seconds":3,"visual":"","voiceover":"","onScreenText":""}]}`,
  };
}

/* ─────────── Art director ─────────── */

export function designSystemPrompt(brand: Brand, project: Project, dna: VisualDna, strategy: Strategy | Record<string, never>) {
  return {
    system: "You are an award-winning art director building a brand-specific design system for social media. Each brand must look like ITSELF — different grid, shape language and photo treatment from other brands. Be decisive.",
    prompt: `${brandContext(brand, project)}

VISUAL DNA: ${JSON.stringify(dna)}
POSITIONING: ${(strategy as Strategy).positioning ?? ""}

Define the design system the whole team will follow for every post/story/carousel. Choose from these layout templates only: photo-overlay (full-bleed photo + gradient + text), split (photo half / solid half), quote-card (typographic, no photo), offer-badge (product photo with a price/offer badge), minimal-bottom (photo with a clean text bar at bottom), big-type (oversized headline on solid/gradient), frame-photo (photo inside a brand frame), carousel-cover (cover slide with number/arrow cue). Pick 4-6 templates that suit THIS brand and will be rotated.
${JSON_ONLY}
{"grid":"","cornerStyle":"sharp|soft|round","frame":"none|thin|thick|corner-marks","shapeLanguage":"","photoTreatment":"","headlineWeight":800,"headlineCase":"normal|upper","accentUse":"","logoPlacement":"top-start|top-end|bottom-start|bottom-end|bottom-center","templates":["photo-overlay"],"notes":""}`,
  };
}

export function artDirectionPrompt(
  brand: Brand,
  project: Project,
  item: ContentItem,
  copy: Record<string, unknown>,
  system: DesignSystem | Record<string, never>,
  dna: VisualDna,
  slideCount: number,
  feedback?: string,
) {
  return {
    system: "You are the art director briefing the designer for one deliverable. Your image prompts are what makes the result look like a real brand photoshoot rather than AI slop: specific subject, lens, light, setting, styling, colour grade, and what to leave empty for text.",
    prompt: `${brandContext(brand, project)}

DESIGN SYSTEM: ${JSON.stringify(system)}
VISUAL DNA: ${JSON.stringify(dna)}
DELIVERABLE: day ${item.day}, ${item.platform} ${item.format}. Topic: ${item.topic}. Visual direction: ${item.visualDirection}
COPY (final, do not rewrite): ${JSON.stringify(copy)}
${feedback ? `REVIEWER FEEDBACK TO FIX: ${feedback}` : ""}

Produce ${slideCount} slide spec(s). For each: choose a template from the design system list, set where the text sits and leave matching empty space in the image prompt. "imagePrompt" must be in English, 60-120 words, describe a photographic/illustrative background WITHOUT any text, letters, logos, watermarks or UI. If the slide should be purely typographic use background "solid" or "gradient" and an empty imagePrompt.
${JSON_ONLY}
{"slides":[{"template":"photo-overlay","headline":"","subhead":"","cta":"","badge":"","background":"image|solid|gradient","imagePrompt":"","textTone":"light|dark","overlay":0.35,"align":"start|center|end"}]}`,
  };
}

/* ─────────── Video ─────────── */

export function videoPrompt(brand: Brand, project: Project, item: ContentItem, copy: Record<string, unknown>, dna: VisualDna) {
  return {
    system: "You write prompts for a text-to-video model. Describe motion, camera, subject, setting, light and mood in concrete cinematic language, in English. No on-screen text or logos (they are added in post). One continuous 8-second shot that captures the hook.",
    prompt: `${brandContext(brand, project)}
VISUAL DNA: ${JSON.stringify(dna)}
VIDEO ENTRY: ${item.topic} — ${item.visualDirection}
SCRIPT & SHOTS: ${JSON.stringify({ script: copy.script, shots: copy.shots })}
${JSON_ONLY}
{"prompt":"90-150 word cinematic prompt for the hero shot"}`,
  };
}

/* ─────────── Reviewer ─────────── */

export function reviewPrompt(brand: Brand, project: Project, item: ContentItem, dna: VisualDna, system: DesignSystem | Record<string, never>, hasImages: boolean, isVideo: boolean) {
  return {
    system: `You are the final quality reviewer — strict, specific, and fair. You catch what a client would catch. ${languageRule(brand)}`,
    prompt: `${brandContext(brand, project)}

DESIGN SYSTEM: ${JSON.stringify(system)}
VISUAL DNA: ${JSON.stringify(dna)}
ENTRY: day ${item.day} ${item.platform} ${item.format}. Topic: ${item.topic}
CAPTION: ${item.caption}
HASHTAGS: ${item.hashtags.join(" ")}
${isVideo ? "VIDEO: reviewing script/shots and prompt; the clip itself needs a human watch." : ""}
${hasImages ? "The attached images are the FINAL composed designs (all slides, in order). Inspect them visually." : "No images attached."}

Check: spelling/grammar and dialect naturalness; text legible on the image (contrast, size, not cut off, not overlapping the logo); logo present and correctly placed; brand colours and fonts respected; composition and hierarchy; photo quality (anatomy, hands, warped objects, nonsense text, artefacts); does it match the visual DNA and the brief; caption/CTA consistent with the design; nothing violates the restricted topics.
Score 0-100. verdict "approve" only if score ≥ 80 and no blocking issue. If "revise", set "target" to the earliest stage that must change: "copy" (wording), "design" (layout/typography/image), or "video".
${JSON_ONLY}
{"score":0,"verdict":"approve|revise","issues":[""],"fixes":["precise instruction for the fix"],"target":"copy|design|video"}`,
  };
}

export function strategyReviewPrompt(brand: Brand, project: Project, strategy: Strategy | Record<string, never>) {
  return {
    system: `You are a strict reviewer of strategy documents. ${languageRule(brand)}`,
    prompt: `${brandContext(brand, project)}

STRATEGY DOCUMENT: ${JSON.stringify(strategy)}

Review for: contradictions, vague claims, unrealistic KPIs, missing sections, pillars not summing to 100, tone/dialect problems, anything unsafe or off-brief.
${JSON_ONLY}
{"score":0,"verdict":"approve|revise","issues":[""],"fixes":[""]}`,
  };
}
