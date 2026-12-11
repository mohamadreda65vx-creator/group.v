import "server-only";
import { getKey, KEY_META, type KeyName } from "@/lib/ai/keys";

/**
 * One thin layer over several AI vendors, so each employee can use whichever model is best at their job.
 * Model ids are plain strings ("provider:model") taken from env / Settings. Nothing here hard-codes a vendor
 * into the business logic — swap a model by changing one env line.
 */

export type Provider = "anthropic" | "openai" | "google" | "fal" | "openrouter";
export interface ModelRef {
  provider: Provider;
  model: string;
}

export interface ImageInput {
  url?: string;
  base64?: string;
  mime?: string;
}

export type Aspect = "1:1" | "4:5" | "9:16" | "16:9";

export function parseModel(value: string): ModelRef {
  const idx = value.indexOf(":");
  if (idx === -1) throw new Error(`Model must look like "provider:model-id", got "${value}".`);
  const provider = value.slice(0, idx) as Provider;
  if (!["anthropic", "openai", "google", "fal", "openrouter"].includes(provider)) throw new Error(`Unknown provider "${provider}".`);
  return { provider, model: value.slice(idx + 1) };
}

export function hasKey(provider: Provider): boolean {
  return Boolean(getKey(provider as KeyName));
}

function key(provider: Provider): string {
  const value = getKey(provider as KeyName);
  if (!value) throw new Error(`مفيش مفتاح لـ ${KEY_META[provider as KeyName].label} — اربطه من صفحة الإعدادات.`);
  return value;
}

async function toInline(image: ImageInput): Promise<{ base64: string; mime: string }> {
  if (image.base64) return { base64: image.base64, mime: image.mime ?? "image/png" };
  if (!image.url) throw new Error("Image input needs url or base64.");
  const res = await fetch(image.url);
  if (!res.ok) throw new Error(`Could not download reference image (${res.status}).`);
  const mime = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  const buf = Buffer.from(await res.arrayBuffer());
  return { base64: buf.toString("base64"), mime };
}

async function http<T>(url: string, init: RequestInit, label: string): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${text.slice(0, 400)}`);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`${label} returned non-JSON: ${text.slice(0, 200)}`);
  }
}

/* ───────────────────────────── TEXT / VISION ───────────────────────────── */

export interface TextRequest {
  model: ModelRef;
  system?: string;
  prompt: string;
  images?: ImageInput[];
  json?: boolean;
  maxTokens?: number;
  webSearch?: boolean;
  temperature?: number;
}

export async function generateText(req: TextRequest): Promise<string> {
  const { provider, model } = req.model;
  const maxTokens = req.maxTokens ?? 8000;

  if (provider === "anthropic") {
    const content: unknown[] = [];
    for (const img of req.images ?? []) {
      const inline = await toInline(img);
      content.push({ type: "image", source: { type: "base64", media_type: inline.mime, data: inline.base64 } });
    }
    content.push({ type: "text", text: req.prompt });
    const body: Record<string, unknown> = {
      model,
      max_tokens: maxTokens,
      system: req.system,
      messages: [{ role: "user", content }],
    };
    if (req.temperature !== undefined) body.temperature = req.temperature;
    if (req.webSearch) body.tools = [{ type: "web_search_20250305", name: "web_search", max_uses: 6 }];
    const data = await http<{ content: { type: string; text?: string }[] }>(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key("anthropic"), "anthropic-version": "2023-06-01" },
        body: JSON.stringify(body),
      },
      "Anthropic",
    );
    return data.content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("\n").trim();
  }

  if (provider === "openai" || provider === "openrouter") {
    const viaRouter = provider === "openrouter";
    const parts: unknown[] = [{ type: "text", text: req.prompt }];
    for (const img of req.images ?? []) {
      const inline = img.url && !img.base64 ? null : await toInline(img);
      parts.push({ type: "image_url", image_url: { url: inline ? `data:${inline.mime};base64,${inline.base64}` : img.url } });
    }
    const data = await http<{ choices: { message: { content: string } }[] }>(
      viaRouter ? "https://openrouter.ai/api/v1/chat/completions" : "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key(provider)}`, ...(viaRouter ? { "x-title": "Osama Group" } : {}) },
        body: JSON.stringify({
          model,
          ...(viaRouter ? { max_tokens: maxTokens } : {}),
          messages: [...(req.system ? [{ role: "system", content: req.system }] : []), { role: "user", content: parts }],
          ...(req.json && !viaRouter ? { response_format: { type: "json_object" } } : {}),
        }),
      },
      viaRouter ? "OpenRouter" : "OpenAI",
    );
    return data.choices[0]?.message?.content?.trim() ?? "";
  }

  if (provider === "google") {
    const parts: unknown[] = [];
    for (const img of req.images ?? []) {
      const inline = await toInline(img);
      parts.push({ inlineData: { mimeType: inline.mime, data: inline.base64 } });
    }
    parts.push({ text: req.prompt });
    const data = await http<{ candidates?: { content?: { parts?: { text?: string }[] } }[] }>(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key("google") },
        body: JSON.stringify({
          ...(req.system ? { systemInstruction: { parts: [{ text: req.system }] } } : {}),
          contents: [{ role: "user", parts }],
          generationConfig: { maxOutputTokens: maxTokens, ...(req.json ? { responseMimeType: "application/json" } : {}) },
        }),
      },
      "Gemini",
    );
    return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
  }

  throw new Error(`Provider "${provider}" cannot generate text.`);
}

/* ───────────────────────────── IMAGES ───────────────────────────── */

export interface ImageRequest {
  model: ModelRef;
  prompt: string;
  aspect: Aspect;
  references?: ImageInput[]; // visual inspiration passed to models that accept it
}

export interface ImageResult {
  base64: string;
  mime: string;
}

const SIZE: Record<Aspect, { w: number; h: number; openai: string }> = {
  "1:1": { w: 1080, h: 1080, openai: "1024x1024" },
  "4:5": { w: 1080, h: 1350, openai: "1024x1536" },
  "9:16": { w: 1080, h: 1920, openai: "1024x1536" },
  "16:9": { w: 1920, h: 1080, openai: "1536x1024" },
};

export function sizeFor(aspect: Aspect) {
  return SIZE[aspect];
}

export async function generateImage(req: ImageRequest): Promise<ImageResult> {
  const { provider, model } = req.model;

  if (provider === "google") {
    const parts: unknown[] = [];
    for (const ref of (req.references ?? []).slice(0, 3)) {
      const inline = await toInline(ref);
      parts.push({ inlineData: { mimeType: inline.mime, data: inline.base64 } });
    }
    parts.push({ text: req.prompt });
    const data = await http<{
      candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType: string }; inline_data?: { data: string; mime_type: string } }[] } }[];
    }>(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key("google") },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: req.aspect } },
        }),
      },
      "Gemini image",
    );
    for (const p of data.candidates?.[0]?.content?.parts ?? []) {
      const inline = p.inlineData ?? (p.inline_data ? { data: p.inline_data.data, mimeType: p.inline_data.mime_type } : null);
      if (inline?.data) return { base64: inline.data, mime: inline.mimeType || "image/png" };
    }
    throw new Error("Gemini returned no image (the prompt may have been blocked).");
  }

  if (provider === "openai") {
    const data = await http<{ data: { b64_json?: string; url?: string }[] }>(
      "https://api.openai.com/v1/images/generations",
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key("openai")}` },
        body: JSON.stringify({ model, prompt: req.prompt, size: SIZE[req.aspect].openai, n: 1 }),
      },
      "OpenAI image",
    );
    const item = data.data[0];
    if (item?.b64_json) return { base64: item.b64_json, mime: "image/png" };
    if (item?.url) {
      const inline = await toInline({ url: item.url });
      return { base64: inline.base64, mime: inline.mime };
    }
    throw new Error("OpenAI returned no image.");
  }

  if (provider === "openrouter") {
    const content: unknown[] = [];
    for (const ref of (req.references ?? []).slice(0, 3)) {
      const inline = await toInline(ref);
      content.push({ type: "image_url", image_url: { url: `data:${inline.mime};base64,${inline.base64}` } });
    }
    content.push({ type: "text", text: `${req.prompt} (aspect ratio ${req.aspect})` });
    const data = await http<{ choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[] }>(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key("openrouter")}`, "x-title": "Osama Group" },
        body: JSON.stringify({ model, modalities: ["image", "text"], messages: [{ role: "user", content }] }),
      },
      "OpenRouter image",
    );
    const dataUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    const m = dataUrl?.match(/^data:([^;]+);base64,(.+)$/);
    if (m) return { base64: m[2], mime: m[1] };
    if (dataUrl?.startsWith("http")) {
      const inline = await toInline({ url: dataUrl });
      return { base64: inline.base64, mime: inline.mime };
    }
    throw new Error("OpenRouter returned no image (this model may not generate images).");
  }

  if (provider === "fal") {
    const { w, h } = SIZE[req.aspect];
    const result = await falRun<{ images?: { url: string }[] }>(model, { prompt: req.prompt, image_size: { width: w, height: h }, num_images: 1 });
    const url = result.images?.[0]?.url;
    if (!url) throw new Error("fal returned no image.");
    const inline = await toInline({ url });
    return { base64: inline.base64, mime: inline.mime };
  }

  throw new Error(`Provider "${provider}" cannot generate images.`);
}

/* ───────────────────────────── VIDEO (async jobs) ───────────────────────────── */

export interface VideoRequest {
  model: ModelRef;
  prompt: string;
  aspect: "9:16" | "16:9" | "1:1";
  seconds?: number;
  firstFrame?: ImageInput;
}

export async function startVideo(req: VideoRequest): Promise<string> {
  const { provider, model } = req.model;

  if (provider === "google") {
    const instance: Record<string, unknown> = { prompt: req.prompt };
    if (req.firstFrame) {
      const inline = await toInline(req.firstFrame);
      instance.image = { bytesBase64Encoded: inline.base64, mimeType: inline.mime };
    }
    const data = await http<{ name: string }>(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:predictLongRunning`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key("google") },
        body: JSON.stringify({ instances: [instance], parameters: { aspectRatio: req.aspect === "1:1" ? "16:9" : req.aspect } }),
      },
      "Veo",
    );
    return `google|${model}|${data.name}`;
  }

  if (provider === "fal") {
    const submit = await http<{ request_id: string }>(
      `https://queue.fal.run/${model}`,
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Key ${key("fal")}` },
        body: JSON.stringify({ prompt: req.prompt, aspect_ratio: req.aspect, duration: String(req.seconds ?? 5) }),
      },
      "fal video",
    );
    return `fal|${model}|${submit.request_id}`;
  }

  throw new Error(`Provider "${provider}" cannot generate video.`);
}

export interface VideoPoll {
  done: boolean;
  bytes?: Buffer;
  mime?: string;
  url?: string;
  error?: string;
}

export async function pollVideo(operation: string): Promise<VideoPoll> {
  const [provider, model, id] = operation.split("|");

  if (provider === "google") {
    const data = await http<{
      done?: boolean;
      error?: { message: string };
      response?: { generateVideoResponse?: { generatedSamples?: { video?: { uri?: string } }[]; raiMediaFilteredReasons?: string[] } };
    }>(`https://generativelanguage.googleapis.com/v1beta/${id}`, { headers: { "x-goog-api-key": key("google") } }, "Veo poll");
    if (!data.done) return { done: false };
    if (data.error) return { done: true, error: data.error.message };
    const uri = data.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
    if (!uri) {
      const why = data.response?.generateVideoResponse?.raiMediaFilteredReasons?.join("; ");
      return { done: true, error: why || "Veo finished without a video." };
    }
    const res = await fetch(uri, { headers: { "x-goog-api-key": key("google") } });
    if (!res.ok) return { done: true, error: `Could not download video (${res.status}).` };
    return { done: true, bytes: Buffer.from(await res.arrayBuffer()), mime: "video/mp4" };
  }

  if (provider === "fal") {
    const status = await http<{ status: string }>(
      `https://queue.fal.run/${model}/requests/${id}/status`,
      { headers: { authorization: `Key ${key("fal")}` } },
      "fal poll",
    );
    if (status.status !== "COMPLETED") return { done: false };
    const result = await http<{ video?: { url: string } }>(
      `https://queue.fal.run/${model}/requests/${id}`,
      { headers: { authorization: `Key ${key("fal")}` } },
      "fal result",
    );
    return result.video?.url ? { done: true, url: result.video.url } : { done: true, error: "fal finished without a video." };
  }

  return { done: true, error: `Unknown video provider "${provider}".` };
}

/* ───────────────────────────── fal helper ───────────────────────────── */

async function falRun<T>(model: string, input: Record<string, unknown>): Promise<T> {
  const headers = { "content-type": "application/json", authorization: `Key ${key("fal")}` };
  const submit = await http<{ request_id: string }>(`https://queue.fal.run/${model}`, { method: "POST", headers, body: JSON.stringify(input) }, "fal submit");
  for (let i = 0; i < 60; i += 1) {
    await new Promise((r) => setTimeout(r, 2000));
    const status = await http<{ status: string }>(`https://queue.fal.run/${model}/requests/${submit.request_id}/status`, { headers }, "fal status");
    if (status.status === "COMPLETED") {
      return http<T>(`https://queue.fal.run/${model}/requests/${submit.request_id}`, { headers }, "fal result");
    }
  }
  throw new Error("fal timed out.");
}


/* ───────────────────────────── FALLBACK CHAINS ─────────────────────────────
 * Each employee has an ordered list of models. If one fails (no key, rate limit, outage, blocked prompt…)
 * the next one takes over immediately, so the employee never stops. Every attempt is recorded.
 */

export interface Attempt {
  model: string;
  ok: boolean;
  error?: string;
}

export class ChainError extends Error {
  attempts: Attempt[];
  constructor(attempts: Attempt[]) {
    super(`كل الموديلات فشلت: ${attempts.map((a) => `${a.model} → ${a.error ?? "?"}`).join(" | ")}`.slice(0, 1400));
    this.attempts = attempts;
  }
}

export const modelId = (m: ModelRef) => `${m.provider}:${m.model}`;

async function runChain<T>(chain: ModelRef[], fn: (m: ModelRef) => Promise<T>, log?: Attempt[]): Promise<{ value: T; used: ModelRef; attempts: Attempt[] }> {
  const attempts: Attempt[] = log ?? [];
  for (const m of chain) {
    if (!hasKey(m.provider)) {
      attempts.push({ model: modelId(m), ok: false, error: "مفيش مفتاح للمزوّد ده" });
      continue;
    }
    try {
      const value = await fn(m);
      attempts.push({ model: modelId(m), ok: true });
      return { value, used: m, attempts };
    } catch (e) {
      attempts.push({ model: modelId(m), ok: false, error: (e instanceof Error ? e.message : String(e)).slice(0, 220) });
    }
  }
  throw new ChainError(attempts);
}

export type ChainResult<T> = { value: T; used: ModelRef; attempts: Attempt[] };

export function generateTextChain(chain: ModelRef[], req: Omit<TextRequest, "model">): Promise<ChainResult<string>> {
  return runChain(chain, async (model) => {
    const out = await generateText({ ...req, model });
    if (!out.trim()) throw new Error("رد فاضي");
    return out;
  });
}

export function generateImageChain(chain: ModelRef[], req: Omit<ImageRequest, "model">): Promise<ChainResult<ImageResult>> {
  return runChain(chain, (model) => generateImage({ ...req, model }));
}

export function startVideoChain(chain: ModelRef[], req: Omit<VideoRequest, "model">): Promise<ChainResult<string>> {
  return runChain(chain, (model) => startVideo({ ...req, model }));
}
