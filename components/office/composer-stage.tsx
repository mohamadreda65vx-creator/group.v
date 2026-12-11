"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DesignCanvas, exportDesign } from "@/components/design/design-canvas";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { ContentItem, DesignPack, Task } from "@/lib/agency/types";

/**
 * Off-screen "print room". When the designer hands over raw AI backgrounds, this renders each slide with the
 * brand's real fonts + logo, exports 1:1 PNGs, uploads them and tells the server the work is delivered.
 */
export function ComposerStage({ tasks, content, onDone }: { tasks: Task[]; content: ContentItem[]; onDone: () => void }) {
  const waiting = tasks.find((t) => t.status === "needs_compose");
  const item = waiting ? content.find((c) => c.id === waiting.contentId) : undefined;
  const pack = (item?.designSpec ?? {}) as Partial<DesignPack>;
  const slides = useMemo(() => pack.slides ?? [], [pack.slides]);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const running = useRef<string | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!waiting || !item || slides.length === 0 || running.current === waiting.id) return;
    running.current = waiting.id;
    const taskId = waiting.id;
    (async () => {
      try {
        await new Promise((r) => setTimeout(r, 400)); // let fonts/images mount
        const client = getSupabaseClient();
        const { data: userData } = await client.auth.getUser();
        const uid = userData.user?.id;
        if (!uid) throw new Error("not signed in");
        const urls: string[] = [];
        for (let i = 0; i < slides.length; i += 1) {
          const node = refs.current[i];
          if (!node) throw new Error("render node missing");
          const blob = await exportDesign(node, slides[i]);
          const path = `${uid}/final/${crypto.randomUUID()}.png`;
          const { error } = await client.storage.from("agency-assets").upload(path, blob, { contentType: "image/png" });
          if (error) throw new Error(error.message);
          urls.push(client.storage.from("agency-assets").getPublicUrl(path).data.publicUrl);
        }
        const res = await fetch(`/api/tasks/${taskId}/compose`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ urls }) });
        if (!res.ok) throw new Error((await res.json()).error ?? "compose failed");
      } catch (e) {
        console.error("compose failed", e);
        await getSupabaseClient().from("tasks").update({ status: "failed", error: `Compose: ${e instanceof Error ? e.message : "unknown"}` }).eq("id", taskId);
      } finally {
        running.current = null;
        setTick((n) => n + 1);
        onDone();
      }
    })();
  }, [waiting, item, slides, onDone]);

  if (!waiting || slides.length === 0) return null;
  return (
    <div aria-hidden="true" style={{ position: "fixed", left: -99999, top: 0, pointerEvents: "none" }}>
      {slides.map((s, i) => (
        <DesignCanvas key={`${waiting.id}-${i}`} spec={s} ref={(el) => { refs.current[i] = el; }} />
      ))}
    </div>
  );
}
