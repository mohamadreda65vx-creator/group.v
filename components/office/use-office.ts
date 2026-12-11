"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { getProject, listContent, listTasks } from "@/lib/supabase/projects";
import type { ContentItem, Project, Task } from "@/lib/agency/types";

const DONE = new Set(["delivered", "approved"]);

export interface OfficeState {
  project: Project | null;
  tasks: Task[];
  content: ContentItem[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/** Live view of one project: initial load + Supabase realtime + a slow poll as a safety net. */
export function useOffice(projectId: string | null): OfficeState {
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [content, setContent] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (!projectId || busy.current) return;
    busy.current = true;
    try {
      const [p, t, c] = await Promise.all([getProject(projectId), listTasks(projectId), listContent(projectId)]);
      setProject(p);
      setTasks(t);
      setContent(c);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر تحميل المشروع");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    setProject(null);
    setTasks([]);
    setContent([]);
    if (!projectId) return;
    setLoading(true);
    void refresh();
    const client = getSupabaseClient();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const bump = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 350);
    };
    const channel = client
      .channel(`office-${projectId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: `project_id=eq.${projectId}` }, bump)
      .on("postgres_changes", { event: "*", schema: "public", table: "content_items", filter: `project_id=eq.${projectId}` }, bump)
      .on("postgres_changes", { event: "*", schema: "public", table: "projects", filter: `id=eq.${projectId}` }, bump)
      .subscribe();
    const poll = setInterval(() => void refresh(), 6000);
    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(poll);
      void client.removeChannel(channel);
    };
  }, [projectId, refresh]);

  return useMemo(() => ({ project, tasks, content, loading, error, refresh }), [project, tasks, content, loading, error, refresh]);
}

export function isRunnable(task: Task, byId: Map<string, Task>): boolean {
  if (task.status !== "queued") return false;
  return task.dependsOn.every((id) => {
    const dep = byId.get(id);
    return !dep || DONE.has(dep.status);
  });
}

/**
 * The "manager" loop. While the office page is open it hands ready tasks to employees:
 * each employee does one thing at a time, different employees work in parallel.
 */
export function useRunner(tasks: Task[], enabled: boolean, onChange: () => void) {
  const inFlight = useRef(new Set<string>());
  const busyAgents = useRef(new Set<string>());
  const [lastError, setLastError] = useState<string | null>(null);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  const call = useCallback(
    async (task: Task) => {
      inFlight.current.add(task.id);
      busyAgents.current.add(task.agent);
      try {
        const res = await fetch(`/api/tasks/${task.id}/run`, { method: "POST" });
        const data = (await res.json()) as { status?: string; error?: string; poll?: boolean };
        if (data.error && data.status === "failed") setLastError(data.error);
        if (data.poll) await new Promise((r) => setTimeout(r, 12000));
      } catch (e) {
        setLastError(e instanceof Error ? e.message : "network error");
      } finally {
        inFlight.current.delete(task.id);
        busyAgents.current.delete(task.agent);
        onChange();
      }
    },
    [onChange],
  );

  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const list = tasksRef.current;
      const byId = new Map(list.map((t) => [t.id, t]));
      for (const task of list) {
        if (inFlight.current.has(task.id) || busyAgents.current.has(task.agent)) continue;
        const pollable = task.kind === "video" && task.status === "working" && typeof task.output.operation === "string";
        if (pollable || isRunnable(task, byId)) void call(task);
      }
    };
    tick();
    const id = setInterval(tick, 2500);
    return () => clearInterval(id);
  }, [enabled, call]);

  return { lastError, clearError: () => setLastError(null) };
}
