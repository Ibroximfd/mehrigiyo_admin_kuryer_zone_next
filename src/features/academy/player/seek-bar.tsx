"use client";

import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

import type { Chapter } from "../types";

import { academyImageUrl, academyMediaUrl, chapterAt, formatClock, parseStoryboardVtt, storyboardCueAt } from "./player-logic";

/**
 * Vaqt chizig'i (184 §4): bosish yoki sudrash bilan o'tish, yuklangan qism,
 * boblar belgisi; ustida — vaqt, bob nomi va kadr (`storyboard`). Kadrlar
 * fayli faqat chiziqqa birinchi marta kirilganda yuklanadi.
 */
export function SeekBar({
  duration,
  time,
  buffered,
  chapters,
  storyboardUrl,
  onSeek,
}: {
  duration: number;
  time: number;
  buffered: number;
  chapters: readonly Chapter[];
  storyboardUrl: string | null;
  onSeek: (seconds: number) => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);

  const vttUrl = academyMediaUrl(storyboardUrl);
  const storyboard = useQuery({
    queryKey: ["academy", "storyboard", vttUrl],
    queryFn: async ({ signal }) => {
      const response = await fetch(vttUrl as string, { signal });
      if (!response.ok) return [];
      return parseStoryboardVtt(await response.text(), vttUrl as string);
    },
    enabled: touched && vttUrl !== null,
    staleTime: Infinity,
    retry: false,
  });

  const safeDuration = duration > 0 ? duration : 0;
  const timeAt = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || safeDuration <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return ratio * safeDuration;
  };
  const percent = (seconds: number) => (safeDuration > 0 ? Math.min(100, (seconds / safeDuration) * 100) : 0);

  const shown = dragging ?? time;
  const preview = dragging ?? hover;
  const previewChapter = preview === null ? null : chapterAt(chapters, preview);
  const cue = preview === null ? null : storyboardCueAt(storyboard.data ?? [], preview);

  return (
    <div className="group/seek relative py-2">
      {preview !== null ? (
        <div
          className="pointer-events-none absolute bottom-full mb-1 flex -translate-x-1/2 flex-col items-center gap-1"
          // Joy — sichqoncha ostidagi vaqtdan hisoblanadi.
          style={{ left: `${percent(preview)}%` }}
        >
          {cue ? (
            <span
              aria-hidden
              className="border-rail-ink/30 block overflow-hidden rounded-md border bg-no-repeat shadow-e2"
              // Kadr — katta varaqdagi bitta katak (`#xywh`).
              style={{
                width: cue.w,
                height: cue.h,
                backgroundImage: `url("${academyImageUrl(cue.url) ?? cue.url}")`,
                backgroundPosition: `-${cue.x}px -${cue.y}px`,
              }}
            />
          ) : null}
          <span className="bg-rail text-rail-ink text-meta rounded-md px-1.5 py-0.5 whitespace-nowrap tabular-nums shadow-e2">
            {formatClock(preview)}
            {previewChapter ? <span data-no-translit> · {previewChapter.title}</span> : null}
          </span>
        </div>
      ) : null}

      <div
        ref={barRef}
        role="slider"
        tabIndex={-1}
        aria-label="Vaqt chizig'i"
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDuration)}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={`${formatClock(shown)} / ${formatClock(safeDuration)}`}
        className="relative h-1 cursor-pointer touch-none rounded-full bg-rail-ink/25 transition-[height] group-hover/seek:h-1.5"
        onPointerEnter={() => setTouched(true)}
        onPointerMove={(event) => {
          const at = timeAt(event.clientX);
          setHover(at);
          if (dragging !== null) setDragging(at);
        }}
        onPointerLeave={() => setHover(null)}
        onPointerDown={(event) => {
          setTouched(true);
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(timeAt(event.clientX));
        }}
        onPointerUp={(event) => {
          if (dragging === null) return;
          const at = timeAt(event.clientX);
          setDragging(null);
          onSeek(at);
        }}
        onPointerCancel={() => setDragging(null)}
      >
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-full bg-rail-ink/40"
          style={{ width: `${percent(buffered)}%` }}
        />
        <span
          aria-hidden
          className="bg-brand absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${percent(shown)}%` }}
        />
        {chapters
          .filter((chapter) => chapter.t > 0)
          .map((chapter) => (
            <span
              key={`${chapter.t}-${chapter.title}`}
              aria-hidden
              className="bg-rail absolute inset-y-0 w-0.5"
              style={{ left: `${percent(chapter.t)}%` }}
            />
          ))}
        <span
          aria-hidden
          className={cn(
            "bg-brand absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-e2 transition-transform",
            dragging === null ? "scale-0 group-hover/seek:scale-100" : "scale-100",
          )}
          style={{ left: `${percent(shown)}%` }}
        />
      </div>
    </div>
  );
}
