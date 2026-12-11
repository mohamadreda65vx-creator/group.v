import "server-only";
import { getKey } from "@/lib/ai/keys";

/**
 * Visual inspiration from several independent sources.
 *  - Keyless (always work): Openverse, Wikimedia Commons.
 *  - With a free key: Unsplash, Pexels, Pixabay.
 *  - Pinterest: there is no open public search API. With an access token we (1) try Pinterest's search endpoint
 *    (works only for approved partner apps), and (2) always resolve Pinterest links the client pastes into the brief:
 *    boards (needs the token and the board must belong to the token's account), and single pins (public og:image).
 * Every source reports ok/count/error so a dead source is visible instead of silently returning nothing.
 */
export type RefSource = "unsplash" | "pexels" | "pixabay" | "pinterest" | "openverse" | "wikimedia" | "client";

export interface RefImage {
  source: RefSource;
  url: string;
  thumb: string;
  credit: string;
  link: string;
}

export interface SourceReport {
  source: RefSource;
  ok: boolean;
  count: number;
  error?: string;
}

const UA = "OsamaGroupBot/1.0 (+https://osama-group.example; social-media-references)";

async function getJson<T>(url: string, headers: Record<string, string> = {}): Promise<{ data: T | null; error?: string }> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, ...headers }, cache: "no-store", signal: AbortSignal.timeout(9000) });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 140).replace(/\s+/g, " ");
      return { data: null, error: `HTTP ${res.status}${body ? ` — ${body}` : ""}` };
    }
    return { data: (await res.json()) as T };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e.message : "network error" };
  }
}

type Fetcher = (query: string, n: number) => Promise<{ items: RefImage[]; error?: string }>;

/* ───────────── keyed sources ───────────── */

const unsplash: Fetcher = async (query, n) => {
  const key = getKey("unsplash");
  if (!key) return { items: [], error: "no key" };
  const { data, error } = await getJson<{ results: { urls: { regular: string; small: string }; user: { name: string }; links: { html: string } }[] }>(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${n}&orientation=portrait`,
    { Authorization: `Client-ID ${key}` },
  );
  return { items: (data?.results ?? []).map((r) => ({ source: "unsplash" as const, url: r.urls.regular, thumb: r.urls.small, credit: `${r.user.name} / Unsplash`, link: r.links.html })), error };
};

const pexels: Fetcher = async (query, n) => {
  const key = getKey("pexels");
  if (!key) return { items: [], error: "no key" };
  const { data, error } = await getJson<{ photos: { src: { large: string; medium: string }; photographer: string; url: string }[] }>(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${n}&orientation=portrait`,
    { Authorization: key },
  );
  return { items: (data?.photos ?? []).map((r) => ({ source: "pexels" as const, url: r.src.large, thumb: r.src.medium, credit: `${r.photographer} / Pexels`, link: r.url })), error };
};

const pixabay: Fetcher = async (query, n) => {
  const key = getKey("pixabay");
  if (!key) return { items: [], error: "no key" };
  const { data, error } = await getJson<{ hits: { largeImageURL: string; webformatURL: string; user: string; pageURL: string }[] }>(
    `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&per_page=${Math.max(3, n)}&image_type=photo&orientation=vertical&safesearch=true`,
  );
  return { items: (data?.hits ?? []).slice(0, n).map((r) => ({ source: "pixabay" as const, url: r.largeImageURL, thumb: r.webformatURL, credit: `${r.user} / Pixabay`, link: r.pageURL })), error };
};

/* ───────────── keyless sources ───────────── */

const openverse: Fetcher = async (query, n) => {
  const { data, error } = await getJson<{ results: { url: string; thumbnail?: string; creator?: string; license?: string; foreign_landing_url?: string; title?: string }[] }>(
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=${Math.min(20, n * 2)}&aspect_ratio=tall&mature=false&license_type=commercial`,
  );
  const items = (data?.results ?? [])
    .filter((r) => r.url && /\.(jpe?g|png|webp)(\?|$)/i.test(r.url))
    .slice(0, n)
    .map((r) => ({
      source: "openverse" as const, url: r.url, thumb: r.thumbnail || r.url,
      credit: `${r.creator || "Unknown"} / Openverse${r.license ? ` (${r.license.toUpperCase()})` : ""}`, link: r.foreign_landing_url || r.url,
    }));
  return { items, error };
};

const wikimedia: Fetcher = async (query, n) => {
  const { data, error } = await getJson<{
    query?: { pages?: Record<string, { imageinfo?: { thumburl?: string; url: string; mime?: string; descriptionurl?: string; extmetadata?: { Artist?: { value?: string } } }[] }> };
  }>(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=${Math.min(30, n * 4)}` +
      `&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=900&origin=*`,
  );
  const items: RefImage[] = [];
  for (const page of Object.values(data?.query?.pages ?? {})) {
    const info = page.imageinfo?.[0];
    if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime ?? "")) continue;
    const artist = (info.extmetadata?.Artist?.value ?? "").replace(/<[^>]+>/g, "").trim().slice(0, 60) || "Wikimedia contributor";
    items.push({ source: "wikimedia", url: info.thumburl || info.url, thumb: info.thumburl || info.url, credit: `${artist} / Wikimedia Commons`, link: info.descriptionurl || info.url });
    if (items.length >= n) break;
  }
  return { items, error };
};

/* ───────────── Pinterest ───────────── */

interface PinterestMedia {
  images?: Record<string, { url: string }>;
}
interface PinterestPin {
  id: string;
  link?: string | null;
  title?: string | null;
  media?: PinterestMedia;
}

const pinImage = (pin: PinterestPin): { url: string; thumb: string } | null => {
  const imgs = pin.media?.images;
  if (!imgs) return null;
  const big = imgs["1200x"] ?? imgs["600x"] ?? imgs["400x300"] ?? Object.values(imgs)[0];
  const small = imgs["600x"] ?? imgs["400x300"] ?? imgs["150x150"] ?? big;
  return big ? { url: big.url, thumb: small?.url ?? big.url } : null;
};

const pinterestAuth = () => {
  const token = getKey("pinterest");
  return token ? { Authorization: `Bearer ${token}` } : null;
};

/** Pinterest search is limited to approved partner apps; on a normal token it returns 401/403 and we report that clearly. */
const pinterestSearch: Fetcher = async (query, n) => {
  const auth = pinterestAuth();
  if (!auth) return { items: [], error: "no token" };
  const { data, error } = await getJson<{ items?: PinterestPin[] }>(
    `https://api.pinterest.com/v5/search/partner/pins?term=${encodeURIComponent(query)}&country_code=US&limit=${n}`,
    auth,
  );
  if (error) return { items: [], error: /40[13]/.test(error) ? "Pinterest search محتاج Partner access — استخدم لينكات بوردات/بنات في البريف بدله" : error };
  const items = (data?.items ?? []).flatMap((p) => {
    const img = pinImage(p);
    return img ? [{ source: "pinterest" as const, url: img.url, thumb: img.thumb, credit: `${p.title || "Pin"} / Pinterest`, link: p.link || `https://www.pinterest.com/pin/${p.id}/` }] : [];
  });
  return { items, error };
};

const isPinterestUrl = (u: string) => /^https?:\/\/(([a-z]{2,3}|www)\.)?pinterest\.[a-z.]+\//i.test(u) || /^https?:\/\/pin\.it\//i.test(u);

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");

async function ogImage(url: string): Promise<{ image: string; title: string; finalUrl: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "accept-language": "en" },
      redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 400_000);
    const meta = (prop: string) =>
      html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`, "i"))?.[1] ??
      html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, "i"))?.[1];
    const image = meta("og:image");
    if (!image) return null;
    return { image: image.replace(/&amp;/g, "&").replace(/\/(\d+x)(\/|$)/, "/736x$2"), title: meta("og:title") ?? "Pin", finalUrl: res.url };
  } catch {
    return null;
  }
}

async function resolvePinterest(url: string, perBoard: number): Promise<{ items: RefImage[]; error?: string }> {
  const auth = pinterestAuth();
  let path: string[] = [];
  try {
    path = new URL(url).pathname.split("/").filter(Boolean);
  } catch {
    return { items: [], error: `رابط مش صالح: ${url}` };
  }

  // Single pin: public page → og:image (works without a token).
  if (path[0] === "pin" || /^https?:\/\/pin\.it\//i.test(url)) {
    const og = await ogImage(url);
    if (og) return { items: [{ source: "pinterest", url: og.image, thumb: og.image, credit: `${og.title.slice(0, 60)} / Pinterest`, link: og.finalUrl }] };
    return { items: [], error: `ماقدرتش أقرا الـ Pin: ${url}` };
  }

  // Board: user/board-name — needs the owner's access token.
  if (path.length >= 2 && path[0] !== "search") {
    if (!auth) return { items: [], error: "رابط بورد Pinterest محتاج Access Token (اربطه من الإعدادات)" };
    const boards = await getJson<{ items?: { id: string; name: string }[] }>("https://api.pinterest.com/v5/boards?page_size=100", auth);
    if (boards.error) return { items: [], error: `Pinterest boards: ${boards.error}` };
    const board = (boards.data?.items ?? []).find((b) => slug(b.name) === slug(decodeURIComponent(path[1])));
    if (!board) return { items: [], error: `البورد "${path[1]}" مش موجود في حساب التوكن ده` };
    const pins = await getJson<{ items?: PinterestPin[] }>(`https://api.pinterest.com/v5/boards/${board.id}/pins?page_size=${perBoard}`, auth);
    if (pins.error) return { items: [], error: `Pinterest pins: ${pins.error}` };
    const items = (pins.data?.items ?? []).flatMap((p) => {
      const img = pinImage(p);
      return img ? [{ source: "pinterest" as const, url: img.url, thumb: img.thumb, credit: `${board.name} / Pinterest`, link: p.link || `https://www.pinterest.com/pin/${p.id}/` }] : [];
    });
    return { items };
  }
  return { items: [], error: `نوع رابط Pinterest مش مدعوم: ${url}` };
}

/** Client-supplied links: direct image URLs stay as they are; Pinterest pins/boards are resolved to real images. */
export async function resolveClientRefs(urls: string[], limit = 8): Promise<{ items: RefImage[]; warnings: string[] }> {
  const items: RefImage[] = [];
  const warnings: string[] = [];
  await Promise.all(
    urls.slice(0, 10).map(async (url) => {
      if (isPinterestUrl(url)) {
        const r = await resolvePinterest(url, 6);
        items.push(...r.items);
        if (r.error) warnings.push(r.error);
      } else {
        items.push({ source: "client", url, thumb: url, credit: "client", link: url });
      }
    }),
  );
  return { items: items.slice(0, limit), warnings };
}

/* ───────────── search ───────────── */

const FETCHERS: { source: RefSource; run: Fetcher; needsKey: boolean }[] = [
  { source: "pinterest", run: pinterestSearch, needsKey: true },
  { source: "unsplash", run: unsplash, needsKey: true },
  { source: "pexels", run: pexels, needsKey: true },
  { source: "pixabay", run: pixabay, needsKey: true },
  { source: "openverse", run: openverse, needsKey: false },
  { source: "wikimedia", run: wikimedia, needsKey: false },
];

export function configuredSources(): string[] {
  return FETCHERS.filter((f) => !f.needsKey || getKey(f.source as "unsplash")).map((f) => f.source);
}

export async function searchReferencesDetailed(queries: string[], perQuery = 4, limit = 14): Promise<{ items: RefImage[]; report: SourceReport[] }> {
  const active = FETCHERS.filter((f) => !f.needsKey || getKey(f.source as "unsplash"));
  const stats = new Map<RefSource, SourceReport>(active.map((f) => [f.source, { source: f.source, ok: false, count: 0 }]));

  const batches = await Promise.all(
    queries.slice(0, 5).map(async (q) => {
      const results = await Promise.all(active.map(async (f) => ({ f, r: await f.run(q, perQuery).catch((e) => ({ items: [] as RefImage[], error: String(e) })) })));
      for (const { f, r } of results) {
        const st = stats.get(f.source)!;
        st.count += r.items.length;
        if (r.items.length) st.ok = true;
        else if (r.error && !st.error) st.error = r.error;
      }
      // Interleave sources so no single one dominates.
      const lists = results.map((x) => x.r.items);
      const mixed: RefImage[] = [];
      const max = Math.max(0, ...lists.map((l) => l.length));
      for (let i = 0; i < max; i += 1) for (const l of lists) if (l[i]) mixed.push(l[i]);
      return mixed;
    }),
  );

  const seen = new Set<string>();
  const items: RefImage[] = [];
  const maxLen = Math.max(0, ...batches.map((b) => b.length));
  for (let i = 0; i < maxLen && items.length < limit; i += 1) {
    for (const batch of batches) {
      const item = batch[i];
      if (item && !seen.has(item.url) && items.length < limit) {
        seen.add(item.url);
        items.push(item);
      }
    }
  }
  return { items, report: Array.from(stats.values()) };
}

export async function searchReferences(queries: string[], perQuery = 4, limit = 14): Promise<RefImage[]> {
  return (await searchReferencesDetailed(queries, perQuery, limit)).items;
}
