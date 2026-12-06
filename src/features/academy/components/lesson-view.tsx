"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Clapperboard, SearchX, ThumbsDown, ThumbsUp, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { inputClass } from "@/components/kit/field";
import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, errorCode, errorMessage } from "@/lib/api-client";
import { academyKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { fetchAcademyLesson, fetchAcademyLessons, sendAcademyFeedback } from "../api";
import { academyImageUrl, formatClock, formatDuration, isPortrait } from "../player/player-logic";
import { usePlayerPrefs } from "../player/use-player-prefs";
import { VideoPlayer, type PlayerHandle } from "../player/video-player";
import {
  pickText,
  type AcademyLesson,
  type AcademyLessonDetail,
  type AcademyLessonPage,
  type ProgressResult,
} from "../types";
import { useAcademyRussian } from "../use-academy";
import { AcademyBody } from "./academy-body";
import { LessonBadges } from "./lesson-card";

const SECTION_LIMIT = 200;
const COMMENT_MAX = 500;

function isNotFound(error: unknown): boolean {
  return errorCode(error) === "not_found" || (error instanceof ApiError && error.status === 404);
}

/**
 * Bitta dars (184 §4): pleyer, tavsif, boblar, fikr va bo'lim darslari.
 * Ruxsat yo'q yoki o'chirilgan dars — `404` (borligi aytilmaydi).
 */
export function LessonView({
  id,
  onBack,
  onOpen,
}: {
  id: number;
  onBack: () => void;
  onOpen: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const russian = useAcademyRussian();
  const [prefs] = usePlayerPrefs();
  const playerRef = useRef<PlayerHandle>(null);

  const lesson = useQuery({
    queryKey: academyKeys.lesson(id),
    queryFn: ({ signal }) => fetchAcademyLesson(id, signal),
    // Havolalar muddatli (`expires_at`) — dars har ochilganda yangidan.
    staleTime: 0,
    gcTime: 0,
    retry: (count, error) => !isNotFound(error) && count < 1,
  });

  // Ochilganda serverda «yangi» belgisi o'chadi — ro'yxat va menyu soni eskiradi.
  const loadedId = lesson.data?.id ?? null;
  useEffect(() => {
    if (loadedId === null) return;
    void queryClient.invalidateQueries({ queryKey: academyKeys.lessonLists, refetchType: "none" });
    void queryClient.invalidateQueries({ queryKey: academyKeys.home });
  }, [loadedId, queryClient]);

  const sectionId = lesson.data?.sectionId ?? null;
  const sectionLessons = useQuery({
    queryKey: academyKeys.lessons({ section: sectionId }),
    queryFn: ({ signal }) => fetchAcademyLessons({ section: sectionId, limit: SECTION_LIMIT }, signal),
    enabled: sectionId !== null,
    staleTime: 60_000,
  });

  const completedRef = useRef<boolean | null>(null);
  const onProgress = (result: ProgressResult) => {
    // Sonlar serverdan: dars va ro'yxatdagi shu dars jarayoni almashtiriladi.
    queryClient.setQueryData<AcademyLessonDetail>(academyKeys.lesson(id), (previous) =>
      previous ? { ...previous, progress: { ...previous.progress, ...result.progress } } : previous,
    );
    queryClient.setQueriesData<AcademyLessonPage>({ queryKey: academyKeys.lessonLists }, (page) =>
      page
        ? {
            ...page,
            results: page.results.map((item) =>
              item.id === id ? { ...item, progress: { ...item.progress, ...result.progress } } : item,
            ),
          }
        : page,
    );
    if (result.progress.completed && completedRef.current === false) {
      toast.success("Dars ko'rildi", { description: "Natijangiz saqlandi." });
      void queryClient.invalidateQueries({ queryKey: academyKeys.home });
    }
    completedRef.current = result.progress.completed;
  };
  const initialCompleted = lesson.data?.progress.completed;
  useEffect(() => {
    if (completedRef.current === null && initialCompleted !== undefined) completedRef.current = initialCompleted;
  }, [initialCompleted]);

  const back = (
    <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 self-start">
      <ArrowLeft className="size-4" />
      Darslarga qaytish
    </Button>
  );

  if (lesson.isPending) {
    return (
      <AcademyBody className="flex flex-col gap-4">
        {back}
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </AcademyBody>
    );
  }

  if (lesson.isError) {
    return (
      <AcademyBody className="flex flex-col gap-4">
        {back}
        {isNotFound(lesson.error) ? (
          <EmptyView
            Icon={SearchX}
            title="Bu dars topilmadi yoki sizga ochiq emas"
            action={<Button onClick={onBack}>Darslarga qaytish</Button>}
          />
        ) : (
          <ErrorView
            message={errorMessage(lesson.error, "Darsni yuklab bo'lmadi")}
            onRetry={() => void lesson.refetch()}
          />
        )}
      </AcademyBody>
    );
  }

  const data = lesson.data;
  const { playback, next, prev } = data;
  const theater = prefs.theater && !isPortrait(data.aspect);
  const chapters = playback?.chapters ?? [];

  const player = playback ? (
    <VideoPlayer
      key={`${data.id}-${playback.mediaId}`}
      lesson={data}
      playback={playback}
      russian={russian}
      onNext={next ? () => onOpen(next.id) : null}
      onPrev={prev ? () => onOpen(prev.id) : null}
      onClose={onBack}
      onProgress={onProgress}
      handleRef={playerRef}
    />
  ) : (
    <PreparingPoster lesson={data} />
  );

  const details = (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {data.section ? (
            <span className="text-ink-faint text-meta" data-no-translit>
              {pickText(data.section.title, russian)}
            </span>
          ) : null}
          {data.code ? (
            <span className="text-ink-faint text-fine font-semibold tabular-nums" data-no-translit>
              {data.code}
            </span>
          ) : null}
          <LessonBadges lesson={data} />
          {data.progress.completed ? (
            <span className="text-ok text-meta inline-flex items-center gap-1 font-semibold">
              <CheckCircle2 aria-hidden className="size-3.5" />
              Ko&apos;rildi
            </span>
          ) : null}
        </div>
        <h1 className="text-ink text-h1 text-balance" data-no-translit>
          {pickText(data.title, russian)}
        </h1>
        <p className="text-ink-faint text-meta">
          {formatDuration(data.durationSec)}
          {data.recordedFor ? <span data-no-translit> · {data.recordedFor}</span> : null}
        </p>
      </div>

      {data.isOutdated ? (
        <p className="bg-warn-soft text-ink text-dense flex items-start gap-2 rounded-xl px-3 py-2">
          <TriangleAlert aria-hidden className="text-warn mt-0.5 size-4 shrink-0" />
          Bu dars yangilanmoqda — saytdagi ko&apos;rinish videodagidan biroz farq qilishi mumkin.
        </p>
      ) : null}

      {pickText(data.summary, russian) ? (
        <p className="text-ink-muted text-body whitespace-pre-line" data-no-translit>
          {pickText(data.summary, russian)}
        </p>
      ) : null}

      {chapters.length > 0 && playback ? (
        <section aria-labelledby="lesson-chapters">
          <h2 id="lesson-chapters" className="text-ink text-title mb-2">
            Boblar
          </h2>
          <ol className="flex flex-col">
            {chapters.map((chapter) => (
              <li key={`${chapter.t}-${chapter.title}`}>
                <button
                  type="button"
                  onClick={() => playerRef.current?.seekTo(chapter.t)}
                  className="hover:bg-subtle focus-visible:ring-brand text-dense flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none focus-visible:ring-2"
                >
                  <span className="text-brand w-12 shrink-0 font-semibold tabular-nums">{formatClock(chapter.t)}</span>
                  <span className="text-ink" data-no-translit>
                    {chapter.title}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <Feedback key={data.id} lessonId={data.id} />
    </div>
  );

  const sidebar = (
    <SectionList
      lessons={sectionLessons.data?.results ?? null}
      isPending={sectionId !== null && sectionLessons.isPending}
      currentId={data.id}
      russian={russian}
      title={data.section ? pickText(data.section.title, russian) : null}
      onOpen={onOpen}
    />
  );

  return (
    <AcademyBody className="flex flex-col gap-4">
      {back}
      {theater ? (
        <>
          {player}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">{details}</div>
            {sidebar}
          </div>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
            {player}
            {details}
          </div>
          {sidebar}
        </div>
      )}
    </AcademyBody>
  );
}

/** Video hali qayta ishlanmoqda — kadr bilan, pleyer o'rnida. */
function PreparingPoster({ lesson }: { lesson: AcademyLessonDetail }) {
  const poster = academyImageUrl(lesson.posterUrl ?? lesson.posterSmallUrl);
  return (
    <div
      className={cn(
        "bg-rail text-rail-ink relative grid place-items-center overflow-hidden rounded-2xl",
        isPortrait(lesson.aspect) ? "mx-auto aspect-9/16 w-full max-w-sm" : "aspect-video w-full",
      )}
    >
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className="absolute inset-0 size-full object-cover opacity-40" />
      ) : null}
      <div className="relative flex flex-col items-center gap-2 p-6 text-center">
        <Clapperboard aria-hidden className="size-9" />
        <p className="text-base font-semibold">Video tayyorlanmoqda</p>
        <p className="text-rail-ink-muted text-dense max-w-xs">Bir necha daqiqadan keyin qayta oching.</p>
      </div>
    </div>
  );
}

function SectionList({
  lessons,
  isPending,
  currentId,
  russian,
  title,
  onOpen,
}: {
  lessons: AcademyLesson[] | null;
  isPending: boolean;
  currentId: number;
  russian: boolean;
  title: string | null;
  onOpen: (id: number) => void;
}) {
  if (isPending) {
    return (
      <div className="flex flex-col gap-2" aria-hidden>
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-16 rounded-xl" />
        ))}
      </div>
    );
  }
  if (!lessons || lessons.length <= 1) return <div />;
  const ordered = [...lessons].sort((a, b) => a.order - b.order);

  return (
    <aside aria-label="Bo'lim darslari" className="flex min-w-0 flex-col gap-2">
      {title ? (
        <h2 className="text-ink text-title" data-no-translit>
          {title}
        </h2>
      ) : null}
      <ol className="flex flex-col gap-1">
        {ordered.map((item, index) => {
          const current = item.id === currentId;
          const poster = academyImageUrl(item.posterSmallUrl);
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-current={current ? "true" : undefined}
                onClick={() => (current ? undefined : onOpen(item.id))}
                className={cn(
                  "focus-visible:ring-brand flex w-full items-center gap-3 rounded-xl p-2 text-left outline-none transition-colors focus-visible:ring-2",
                  current ? "bg-brand-soft" : "hover:bg-subtle",
                )}
              >
                <span className="text-ink-faint text-fine w-5 shrink-0 text-right font-semibold tabular-nums">
                  {index + 1}
                </span>
                <span className="bg-rail relative block aspect-video w-24 shrink-0 overflow-hidden rounded-lg">
                  {poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={poster} alt="" loading="lazy" className="size-full object-cover" />
                  ) : null}
                  {item.progress.percent > 0 && !item.progress.completed ? (
                    <span aria-hidden className="bg-rail-ink/25 absolute inset-x-0 bottom-0 h-0.5">
                      <span
                        className="bg-brand block h-full"
                        style={{ width: `${Math.min(100, item.progress.percent)}%` }}
                      />
                    </span>
                  ) : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span
                    className={cn("text-dense line-clamp-2", current ? "text-brand font-semibold" : "text-ink font-medium")}
                    data-no-translit
                  >
                    {pickText(item.title, russian)}
                  </span>
                  <span className="text-ink-faint text-meta flex items-center gap-1 tabular-nums">
                    {item.progress.completed ? (
                      <CheckCircle2 aria-label="Ko'rildi" className="text-ok size-3.5" />
                    ) : null}
                    {formatClock(item.durationSec)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

/** «Bu dars foydali bo'ldimi?» — bitta odamga bitta fikr, qayta yuborsa almashadi. */
function Feedback({ lessonId }: { lessonId: number }) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);

  const send = useMutation({
    mutationFn: (input: { helpful: boolean; comment?: string }) =>
      sendAcademyFeedback(lessonId, input.helpful, input.comment),
    onSuccess: () => setSent(true),
    onError: (error) => toast.error(errorMessage(error, "Fikr yuborilmadi")),
  });

  if (sent) {
    return (
      <p role="status" className="bg-ok-soft text-ink text-dense rounded-xl px-3 py-2">
        Rahmat! Fikringiz yuborildi.
      </p>
    );
  }

  return (
    <section aria-labelledby="lesson-feedback" className="border-line flex flex-col gap-2 rounded-2xl border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="lesson-feedback" className="text-ink text-dense mr-auto font-semibold">
          Bu dars foydali bo&apos;ldimi?
        </h2>
        <Button
          variant={choice === true ? "default" : "outline"}
          size="sm"
          disabled={send.isPending}
          onClick={() => {
            setChoice(true);
            send.mutate({ helpful: true });
          }}
        >
          <ThumbsUp className="size-4" />
          Ha
        </Button>
        <Button
          variant={choice === false ? "default" : "outline"}
          size="sm"
          disabled={send.isPending}
          onClick={() => setChoice(false)}
        >
          <ThumbsDown className="size-4" />
          Yo&apos;q
        </Button>
      </div>
      {choice === false ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            send.mutate({ helpful: false, comment });
          }}
        >
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value.slice(0, COMMENT_MAX))}
            placeholder="Nima tushunarsiz bo'ldi? (ixtiyoriy)"
            aria-label="Izoh"
            rows={3}
            maxLength={COMMENT_MAX}
            className={cn(inputClass, "h-auto py-2")}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-ink-faint text-meta tabular-nums">
              {comment.length} / {COMMENT_MAX}
            </span>
            <Button type="submit" size="sm" disabled={send.isPending}>
              Yuborish
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
