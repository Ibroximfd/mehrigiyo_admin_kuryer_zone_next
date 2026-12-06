"use client";

import { CheckCircle2, PlayCircle } from "lucide-react";

import { cn } from "@/lib/utils";

import { academyImageUrl, formatClock, formatDuration } from "../player/player-logic";
import { pickText, type AcademyLesson } from "../types";

const TAG = "inline-flex h-5 shrink-0 items-center rounded-full px-1.5 text-fine font-semibold whitespace-nowrap";

/** Dars holati yorlig'i (184 §3): yangi → yangilangan → yangilanmoqda. */
export function LessonBadges({ lesson }: { lesson: AcademyLesson }) {
  return (
    <>
      {lesson.isNew ? (
        <span className={cn(TAG, "bg-brand-soft text-brand")}>Yangi</span>
      ) : lesson.isUpdated ? (
        <span className={cn(TAG, "bg-brand-soft text-brand")}>Yangilandi</span>
      ) : null}
      {lesson.isOutdated ? <span className={cn(TAG, "bg-warn-soft text-warn")}>Yangilanmoqda</span> : null}
    </>
  );
}

/** Ro'yxatdagi dars kartasi: kadr, davomiylik, ko'rilgan qismi, holat. */
export function LessonCard({
  lesson,
  russian,
  onOpen,
}: {
  lesson: AcademyLesson;
  russian: boolean;
  onOpen: (id: number) => void;
}) {
  const poster = academyImageUrl(lesson.posterSmallUrl ?? lesson.posterUrl);
  const { percent, completed } = lesson.progress;
  const summary = pickText(lesson.summary, russian);

  return (
    <button
      type="button"
      onClick={() => onOpen(lesson.id)}
      className="group bg-surface border-line hover:border-line-strong focus-visible:ring-brand flex flex-col overflow-hidden rounded-2xl border text-left outline-none transition-[border-color,box-shadow] hover:shadow-e2 focus-visible:ring-2"
    >
      <span className="bg-rail relative block aspect-video w-full overflow-hidden">
        {poster ? (
          // Kadr serverdan tayyor kichik o'lchamda keladi — `next/image` kerak emas.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            loading="lazy"
            decoding="async"
            className={cn(
              "size-full transition-transform duration-300 group-hover:scale-105",
              lesson.aspect === "9:16" ? "object-contain" : "object-cover",
            )}
          />
        ) : null}
        <span className="text-rail-ink absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover:opacity-100">
          <PlayCircle aria-hidden className="size-11 drop-shadow" />
        </span>
        {lesson.durationSec > 0 ? (
          <span className="bg-rail/85 text-rail-ink text-fine absolute right-2 bottom-2 rounded-md px-1.5 py-0.5 font-semibold tabular-nums">
            {formatClock(lesson.durationSec)}
          </span>
        ) : null}
        {completed ? (
          <span className="bg-ok-soft text-ok text-fine absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold">
            <CheckCircle2 aria-hidden className="size-3.5" />
            Ko&apos;rildi
          </span>
        ) : null}
        {percent > 0 && !completed ? (
          <span aria-hidden className="bg-rail-ink/25 absolute inset-x-0 bottom-0 h-1">
            {/* Ko'rilgan foiz — serverdan (`progress.percent`). */}
            <span className="bg-brand block h-full" style={{ width: `${Math.min(100, percent)}%` }} />
          </span>
        ) : null}
      </span>

      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="flex flex-wrap items-center gap-1.5">
          {lesson.code ? (
            <span className="text-ink-faint text-fine font-semibold tabular-nums" data-no-translit>
              {lesson.code}
            </span>
          ) : null}
          <LessonBadges lesson={lesson} />
        </span>
        <span className="text-ink text-body line-clamp-2 font-semibold" data-no-translit>
          {pickText(lesson.title, russian)}
        </span>
        {summary ? (
          <span className="text-ink-muted text-dense line-clamp-2" data-no-translit>
            {summary}
          </span>
        ) : null}
        <span className="text-ink-faint text-meta mt-auto pt-1">
          {completed
            ? "Ko'rilgan"
            : percent > 0
              ? `${percent} % ko'rildi`
              : lesson.durationSec > 0
                ? formatDuration(lesson.durationSec)
                : "Video tayyorlanmoqda"}
        </span>
      </span>
    </button>
  );
}
