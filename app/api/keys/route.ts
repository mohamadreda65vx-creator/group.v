import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/ai/crypto";
import { KEY_META, type KeyName } from "@/lib/ai/keys";

export const runtime = "nodejs";

const NAMES = Object.keys(KEY_META) as KeyName[];

async function user() {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  return data.user;
}

/** A cheap, read-only call per provider to confirm the key is real before saving it. */
async function verify(name: KeyName, key: string): Promise<{ ok: boolean; checked: boolean; message?: string }> {
  try {
    let res: Response | null = null;
    if (name === "anthropic") res = await fetch("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
    else if (name === "openai") res = await fetch("https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` } });
    else if (name === "google") res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key } });
    else if (name === "openrouter") res = await fetch("https://openrouter.ai/api/v1/auth/key", { headers: { authorization: `Bearer ${key}` } });
    else if (name === "pinterest") res = await fetch("https://api.pinterest.com/v5/user_account", { headers: { authorization: `Bearer ${key}` } });
    else if (name === "unsplash") res = await fetch("https://api.unsplash.com/photos?per_page=1", { headers: { Authorization: `Client-ID ${key}` } });
    else if (name === "pexels") res = await fetch("https://api.pexels.com/v1/search?query=cafe&per_page=1", { headers: { Authorization: key } });
    else if (name === "pixabay") res = await fetch(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=cafe&per_page=3`);
    if (!res) return { ok: true, checked: false }; // fal has no free read-only endpoint
    if (res.ok) return { ok: true, checked: true };
    return { ok: false, checked: true, message: res.status === 401 || res.status === 403 || res.status === 400 ? "المفتاح مش صحيح أو مالوش صلاحية." : `المزوّد رد بخطأ ${res.status}.` };
  } catch {
    return { ok: true, checked: false, message: "ماقدرتش أتأكد من المفتاح دلوقتي (مشكلة اتصال)، اتحفظ من غير تحقق." };
  }
}

export async function GET() {
  const u = await user();
  if (!u) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  let saved: { provider: string; last4: string; verified: boolean }[] = [];
  let storageReady = true;
  try {
    const { data, error } = await createAdminClient().from("provider_keys").select("provider, last4, verified").eq("owner_ref", u.id);
    if (error) storageReady = false;
    saved = (data ?? []) as typeof saved;
  } catch {
    storageReady = false;
  }
  return NextResponse.json({
    storageReady,
    keys: NAMES.map((name) => {
      const row = saved.find((s) => s.provider === name);
      return {
        provider: name, label: KEY_META[name].label, help: KEY_META[name].help, group: KEY_META[name].group,
        source: row ? "saved" : process.env[KEY_META[name].env] ? "server" : null, last4: row?.last4 ?? "", verified: row?.verified ?? false,
      };
    }),
  });
}

export async function PUT(request: Request) {
  const u = await user();
  if (!u) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { provider, key } = (await request.json()) as { provider: KeyName; key: string };
  if (!NAMES.includes(provider) || !key?.trim()) return NextResponse.json({ error: "بيانات ناقصة." }, { status: 400 });
  const clean = key.trim();
  const check = await verify(provider, clean);
  if (!check.ok) return NextResponse.json({ error: check.message }, { status: 422 });
  try {
    const { error } = await createAdminClient().from("provider_keys").upsert({
      owner_ref: u.id, provider, key_enc: encrypt(clean), last4: clean.slice(-4), verified: check.checked, updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "فشل الحفظ" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, verified: check.checked, note: check.message });
}

export async function DELETE(request: Request) {
  const u = await user();
  if (!u) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const provider = new URL(request.url).searchParams.get("provider");
  if (!provider || !NAMES.includes(provider as KeyName)) return NextResponse.json({ error: "provider required" }, { status: 400 });
  await createAdminClient().from("provider_keys").delete().eq("owner_ref", u.id).eq("provider", provider);
  return NextResponse.json({ ok: true });
}
