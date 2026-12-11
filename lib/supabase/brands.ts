import { getSupabaseClient } from "@/lib/supabase/client";
import { brandFromRow, brandToRow } from "@/lib/agency/mappers";
import type { Brand } from "@/lib/agency/types";

export async function listBrands(): Promise<Brand[]> {
  const { data, error } = await getSupabaseClient().from("brands").select("*").order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => brandFromRow(r as Record<string, unknown>));
}

export async function getBrandById(id: string): Promise<Brand | null> {
  const { data, error } = await getSupabaseClient().from("brands").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? brandFromRow(data as Record<string, unknown>) : null;
}

export async function saveBrand(brand: Partial<Brand> & { name: string }, id?: string): Promise<Brand> {
  const client = getSupabaseClient();
  const row = brandToRow(brand);
  if (id) {
    const { data, error } = await client.from("brands").update(row).eq("id", id).select("*").single();
    if (error) throw new Error(error.message);
    return brandFromRow(data as Record<string, unknown>);
  }
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) throw new Error("لازم تسجّل دخول الأول.");
  const { data, error } = await client.from("brands").insert({ ...row, owner_ref: userData.user.id }).select("*").single();
  if (error) throw new Error(error.message);
  return brandFromRow(data as Record<string, unknown>);
}

export async function deleteBrand(id: string) {
  const { error } = await getSupabaseClient().from("brands").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function uploadBrandFile(file: File, folder = "brand"): Promise<string> {
  const client = getSupabaseClient();
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) throw new Error("لازم تسجّل دخول الأول.");
  const ext = file.name.split(".").pop() || "png";
  const path = `${userData.user.id}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await client.storage.from("agency-assets").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return client.storage.from("agency-assets").getPublicUrl(path).data.publicUrl;
}
