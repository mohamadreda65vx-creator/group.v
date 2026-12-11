import { getSupabaseClient } from "@/lib/supabase/client";
import { contentFromRow, projectFromRow, taskFromRow } from "@/lib/agency/mappers";
import type { ContentItem, Project, Task } from "@/lib/agency/types";

type Row = Record<string, unknown>;

export async function listProjects(brandId?: string): Promise<Project[]> {
  let q = getSupabaseClient().from("projects").select("*").order("created_at", { ascending: false });
  if (brandId) q = q.eq("brand_id", brandId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => projectFromRow(r as Row));
}

export async function getProject(id: string): Promise<Project | null> {
  const { data, error } = await getSupabaseClient().from("projects").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? projectFromRow(data as Row) : null;
}

export async function listTasks(projectId: string): Promise<Task[]> {
  const { data, error } = await getSupabaseClient().from("tasks").select("*").eq("project_id", projectId).order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => taskFromRow(r as Row));
}

export async function listContent(projectId: string): Promise<ContentItem[]> {
  const { data, error } = await getSupabaseClient().from("content_items").select("*").eq("project_id", projectId).order("day", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => contentFromRow(r as Row));
}

export async function deleteProject(id: string) {
  const { error } = await getSupabaseClient().from("projects").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
