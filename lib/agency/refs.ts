import "server-only";
import { getKey } from "@/lib/ai/keys";

/**
 * Visual inspiration from several independent sources. Each source is optional (needs its own free API key);
 * whatever is configured gets used, and results are interleaved so no single source dominates.
 * Pinterest / Behance / Instagram have no open search API, so for those the client pastes links or uploads
 * screenshots (they enter as source "client" / "competitor").
 */
export interface RefImage {
  source: "unsplash" | "pexels" | "pixabay";
  url: string;
  thumb: string;
  credit: string;
  link: string;
}

async function getJson<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  try {
    const res = await fetch(url, { headers, cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function unsplash(query: string, n: number): Promise<RefImage[]> {
  const key = getKey("unsplash");
  if (!key) return [];
  const data = await getJson<{ results: { urls: { regular: string; small: string }; user: { name: string }; links: { html: string } }[] }>(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${n}&orientation=portrait`,
    { Authorization: `Client-ID ${key}` },
  );
  return (data?.results ?? []).map((r) => ({ source: "unsplash", url: r.urls.regular, thumb: r.urls.small, credit: `${r.user.name} / Unsplash`, link: r.links.html }));
}

async function pexels(query: string, n: number): Promise<RefImage[]> {
  const key = getKey("pexels");
  if (!key) return [];
  const data = await getJson<{ photos: { src: { large: string; medium: string }; photographer: string; url: string }[] }>(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${n}&orientation=portrait`,
    { Authorization: key },
  );
  return (data?.photos ?? []).map((r) => ({ source: "pexels", url: r.src.large, thumb: r.src.medium, credit: `${r.photographer} / Pexels`, link: r.url }));
}

async function pixabay(query: string, n: number): Promise<RefImage[]> {
  const key = getKey("pixabay");
  if (!key) return [];
  const data = await getJson<{ hits: { largeImageURL: string; webformatURL: string; user: string; pageURL: string }[] }>(
    `https://pixabay.com/api/?key=${key}&q=${encodeURIComponent(query)}&per_page=${Math.max(3, n)}&image_type=photo&orientation=vertical&safesearch=true`,
  );
  return (data?.hits ?? []).slice(0, n).map((r) => ({ source: "pixabay", url: r.largeImageURL, thumb: r.webformatURL, credit: `${r.user} / Pixabay`, link: r.pageURL }));
}

export function configuredSources(): string[] {
  const out: string[] = [];
  if (getKey("unsplash")) out.push("unsplash");
  if (getKey("pexels")) out.push("pexels");
  if (getKey("pixabay")) out.push("pixabay");
  return out;
}

export async function searchReferences(queries: string[], perQuery = 4, limit = 14): Promise<RefImage[]> {
  const batches = await Promise.all(
    queries.slice(0, 5).map(async (q) => {
      const [a, b, c] = await Promise.all([unsplash(q, perQuery), pexels(q, perQuery), pixabay(q, perQuery)]);
      const mixed: RefImage[] = [];
      const max = Math.max(a.length, b.length, c.length);
      for (let i = 0; i < max; i += 1) for (const list of [a, b, c]) if (list[i]) mixed.push(list[i]);
      return mixed;
    }),
  );
  const seen = new Set<string>();
  const result: RefImage[] = [];
  const maxLen = Math.max(0, ...batches.map((b) => b.length));
  for (let i = 0; i < maxLen && result.length < limit; i += 1) {
    for (const batch of batches) {
      const item = batch[i];
      if (item && !seen.has(item.url) && result.length < limit) {
        seen.add(item.url);
        result.push(item);
      }
    }
  }
  return result;
}
