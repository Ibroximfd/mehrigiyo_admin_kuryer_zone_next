"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, PlayCircle, SearchX } from "lucide-react";
import { parseAsBoolean, parseAsString, useQueryState } from "nuqs";
import { useEffect, useMemo, useRef } from "react";

import { PageHeader } from "@/components/kit/page-header";
import { SearchInput } from "@/components/kit/search-input";
import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { errorMessage } from "@/lib/api-client";
import { academyKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { fetchAcademyLessons, markAcademySeen } from "../api";
import { academyImageUrl, formatClock, formatDuration } from "../player/player-logic";
import { pickText, type AcademyHome, type AcademyLesson, type AcademyTrack } from "../types";
import { useAcademyHome, useAcademyRussian } from "../use-academy";
import { AcademyBody } from "./academy-body";
import { LessonCard } from "./lesson-card";

/** Yo'nalish ro'yxati bitta so'rovda (bo'limlar soni kichik). */
const TRACK_LIMIT = 200;

/**
 * «Qo'llanma» bosh sahifasi (184 §3): davom ettirish, umumiy natija,
 * yo'nalishlar (o'ziniki birinchi), bo'limlar bo'yicha darslar, qidiruv va
 * «Ko'rilmaganlar». Sonlar va foizlar — serverniki.
 */
export function AcademyHomeView({ onOpen }: { onOpen: (id: number) => void }) {
  const home = useAcademyHome();
  const russian = useAcademyRussian();
  const online = useOnlineStatus();
  const queryClient = useQueryClient();

  // Bo'lim ochildi — menyudagi «yangi» soni nolga (bir marta).
  const seenSent = useRef(false);
  const unseen = home.data?.unseenCount ?? 0;
  useEffect(() => {
    if (seenSent.current || unseen <= 0) return;
    seenSent.current = true;
    void markAcademySeen().then(
      () => queryClient.invalidateQueries({ queryKey: academyKeys.home }),
      () => undefined,
    );
  }, [unseen, queryClient]);

  if (home.isPending) return <HomeSkeleton />;
  if (home.isError && !home.data) {
    return (
      <Shell>
        <ErrorView
          message={errorMessage(home.error, "Darslarni yuklab bo'lmadi")}
          onRetry={() => void home.refetch()}
        />
      </Shell>
    );
  }
  if (!home.data) {
    return (
      <Shell>
        <EmptyView
          Icon={BookOpen}
          title="Qo'llanma hali yoqilmagan"
          description="Server bu bo'limni qo'llab-quvvatlashi bilan darslar shu yerda chiqadi."
        />
      </Shell>
    );
  }

  return <HomeReady data={home.data} russian={russian} online={online} onOpen={onOpen} />;
}

function Shell({ title = "Qo'llanma", children }: { title?: string; children: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} />
      <AcademyBody>{children}</AcademyBody>
    </>
  );
}

function HomeReady({
  data,
  russian,
  online,
  onOpen,
}: {
  data: AcademyHome;
  russian: boolean;
  online: boolean;
  onOpen: (id: number) => void;
}) {
  const [trackParam, setTrack] = useQueryState("yonalish", parseAsString);
  const [query, setQuery] = useQueryState("q", parseAsString.withDefault(""));
  const [unfinished, setUnfinished] = useQueryState("korilmagan", parseAsBoolean.withDefault(false));
  const debounced = useDebouncedValue(query.trim(), 300);

  const fallbackTrack = data.tracks.find((track) => track.isOwn) ?? data.tracks[0] ?? null;
  const track = data.tracks.find((item) => item.key === trackParam) ?? fallbackTrack;
  const filtering = debounced !== "" || unfinished;

  const lessons = useQuery({
    queryKey: academyKeys.lessons({ track: track?.key ?? null, q: debounced, unfinished }),
    queryFn: ({ signal }) =>
      fetchAcademyLessons({ track: track?.key, q: debounced || null, unfinished, limit: TRACK_LIMIT }, signal),
    enabled: track !== null,
    staleTime: 60_000,
    placeholderData: (previous) => previous,
  });

  const title = pickText(data.title, russian) || "Qo'llanma";
  const totals = data.totals;

  return (
    <>
      <PageHeader
        title={title}
        description={
          totals.lessonsTotal > 0
            ? `${totals.lessonsTotal} darsdan ${totals.lessonsCompleted} tasi ko'rildi · ${formatDuration(totals.durationSecTotal)}`
            : undefined
        }
        actions={
          totals.lessonsTotal > 0 ? <ProgressRing percent={totals.percent} label="Umumiy natija" /> : null
        }
      >
        {data.tracks.length > 1 ? (
          <TrackTabs
            tracks={data.tracks}
            value={track?.key ?? ""}
            russian={russian}
            onChange={(key) => void setTrack(key === fallbackTrack?.key ? null : key)}
          />
        ) : null}
      </PageHeader>

      <AcademyBody className="flex flex-col gap-5">
        {!online ? (
          <p role="status" className="bg-subtle text-ink-muted text-dense rounded-xl px-3 py-2">
            Internet yo&apos;q — saqlangan ro&apos;yxat ko&apos;rsatilmoqda
          </p>
        ) : null}

        {data.continueLesson && !filtering ? (
          <ContinueCard data={data} russian={russian} onOpen={onOpen} />
        ) : null}

        {data.tracks.length === 0 ? (
          <EmptyView
            Icon={BookOpen}
            title="Hozircha darslar yo'q"
            description="Yangi dars chiqishi bilan shu yerda paydo bo'ladi va menyuda belgi yonadi."
          />
        ) : track ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={query}
                onChange={(value) => void setQuery(value || null)}
                placeholder="Dars qidirish…"
                isSearching={lessons.isFetching && debounced !== ""}
                className="min-w-0 flex-1 sm:max-w-md"
              />
              <Button
                variant={unfinished ? "default" : "outline"}
                aria-pressed={unfinished}
                onClick={() => void setUnfinished(unfinished ? null : true)}
              >
                Ko&apos;rilmaganlar
              </Button>
              {track.partial ? (
                <span className="text-ink-faint text-meta">Faqat sizga ochiq darslar ko&apos;rsatilgan</span>
              ) : null}
            </div>

            <TrackLessons
              track={track}
              russian={russian}
              filtering={filtering}
              query={debounced}
              lessons={lessons.data?.results ?? null}
              isPending={lessons.isPending}
              error={lessons.isError && !lessons.data ? lessons.error : null}
              onRetry={() => void lessons.refetch()}
              onClear={() => {
                void setQuery(null);
                void setUnfinished(null);
              }}
              onOpen={onOpen}
            />
          </>
        ) : null}
      </AcademyBody>
    </>
  );
}

function TrackLessons({
  track,
  russian,
  filtering,
  query,
  lessons,
  isPending,
  error,
  onRetry,
  onClear,
  onOpen,
}: {
  track: AcademyTrack;
  russian: boolean;
  filtering: boolean;
  query: string;
  lessons: AcademyLesson[] | null;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  onClear: () => void;
  onOpen: (id: number) => void;
}) {
  // Bo'limlar — server tartibida; darslar shu bo'limga tegishlilari.
  const groups = useMemo(() => {
    if (!lessons) return [];
    const bySection = new Map<number | null, AcademyLesson[]>();
    for (const lesson of lessons) {
      const list = bySection.get(lesson.sectionId) ?? [];
      list.push(lesson);
      bySection.set(lesson.sectionId, list);
    }
    const ordered = [...track.sections].sort((a, b) => a.order - b.order);
    const result = ordered
      .map((section) => ({ section, lessons: (bySection.get(section.id) ?? []).sort((a, b) => a.order - b.order) }))
      .filter((group) => group.lessons.length > 0);
    const loose = bySection.get(null);
    return loose?.length ? [...result, { section: null, lessons: loose }] : result;
  }, [lessons, track.sections]);

  if (error) return <ErrorView message={errorMessage(error, "Darslarni yuklab bo'lmadi")} onRetry={onRetry} />;
  if (isPending || !lessons) return <LessonsSkeleton />;

  if (lessons.length === 0) {
    return filtering ? (
      <EmptyView
        Icon={SearchX}
        title={query ? `«${query}» bo'yicha dars topilmadi` : "Ko'rilmagan dars qolmadi"}
        description={query ? "Boshqa so'z bilan qidirib ko'ring." : "Bu yo'nalishdagi hamma darslarni ko'rgansiz."}
        action={
          <Button variant="outline" onClick={onClear}>
            Filtrni tozalash
          </Button>
        }
      />
    ) : (
      <EmptyView
        Icon={BookOpen}
        title="Bu yo'nalishda hozircha dars yo'q"
        description="Darslar chiqishi bilan shu yerda paydo bo'ladi."
      />
    );
  }

  if (filtering) {
    return (
      <LessonGrid>
        {lessons.map((lesson) => (
          <LessonCard key={lesson.id} lesson={lesson} russian={russian} onOpen={onOpen} />
        ))}
      </LessonGrid>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      {groups.map(({ section, lessons: items }, index) => (
        <section key={section?.id ?? "loose"} aria-labelledby={`academy-section-${section?.id ?? "loose"}`}>
          <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id={`academy-section-${section?.id ?? "loose"}`} className="text-ink text-title" data-no-translit>
              <span className="text-ink-faint mr-2 tabular-nums">{index + 1}.</span>
              {section ? pickText(section.title, russian) : "Boshqa darslar"}
            </h2>
            {section ? (
              <span className="text-ink-faint text-meta tabular-nums">
                {section.lessonsCompleted} / {section.lessonsTotal} · {formatDuration(section.durationSecTotal)}
              </span>
            ) : null}
            {section?.hasNew ? (
              <span className="bg-brand-soft text-brand text-fine rounded-full px-1.5 py-0.5 font-semibold">Yangi</span>
            ) : null}
          </header>
          <LessonGrid>
            {items.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} russian={russian} onOpen={onOpen} />
            ))}
          </LessonGrid>
        </section>
      ))}
    </div>
  );
}

/** Yo'nalish tanlagichi — o'ziniki birinchi (server tartibi). */
function TrackTabs({
  tracks,
  value,
  russian,
  onChange,
}: {
  tracks: readonly AcademyTrack[];
  value: string;
  russian: boolean;
  onChange: (key: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Yo'nalish"
      className="bg-subtle border-line inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border p-0.5"
    >
      {tracks.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.key)}
            className={cn(
              "focus-visible:ring-brand shrink-0 rounded-md px-3 py-1.5 text-dense font-semibold whitespace-nowrap outline-none transition-colors focus-visible:ring-2",
              active ? "bg-surface text-ink shadow-e1" : "text-ink-muted hover:text-ink",
            )}
          >
            <span data-no-translit>{pickText(item.title, russian)}</span>
          </button>
        );
      })}
    </div>
  );
}

function LessonGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</div>;
}

function ContinueCard({
  data,
  russian,
  onOpen,
}: {
  data: AcademyHome;
  russian: boolean;
  onOpen: (id: number) => void;
}) {
  const item = data.continueLesson;
  if (!item) return null;
  const poster = academyImageUrl(item.posterSmallUrl);
  const started = item.positionSec > 0;
  const progress = item.durationSec > 0 ? Math.min(100, (item.positionSec / item.durationSec) * 100) : 0;

  return (
    <button
      type="button"
      onClick={() => onOpen(item.lessonId)}
      className="group bg-surface border-line hover:border-line-strong focus-visible:ring-brand flex items-center gap-4 overflow-hidden rounded-2xl border p-3 text-left outline-none transition-[border-color,box-shadow] hover:shadow-e2 focus-visible:ring-2 sm:p-4"
    >
      <span className="bg-rail relative block aspect-video w-36 shrink-0 overflow-hidden rounded-xl sm:w-48">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="size-full object-cover" />
        ) : null}
        <span className="text-rail-ink absolute inset-0 grid place-items-center">
          <PlayCircle aria-hidden className="size-10 drop-shadow transition-transform group-hover:scale-110" />
        </span>
        {started ? (
          <span aria-hidden className="bg-rail-ink/25 absolute inset-x-0 bottom-0 h-1">
            <span className="bg-brand block h-full" style={{ width: `${progress}%` }} />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-brand text-meta font-semibold tracking-wide uppercase">
          {started ? "Davom ettirish" : "Keyingi dars"}
        </span>
        <span className="text-ink text-lg2 line-clamp-2 font-semibold" data-no-translit>
          {pickText(item.title, russian)}
        </span>
        <span className="text-ink-muted text-dense tabular-nums">
          {started
            ? `${formatClock(item.positionSec)} / ${formatClock(item.durationSec)}`
            : formatDuration(item.durationSec)}
        </span>
      </span>
    </button>
  );
}

/** Umumiy natija halqasi — foiz serverdan (`totals.percent`). */
function ProgressRing({ percent, label }: { percent: number; label: string }) {
  const value = Math.min(100, Math.max(0, percent));
  return (
    <span
      role="img"
      aria-label={`${label}: ${value} %`}
      title={label}
      className="relative grid size-11 place-items-center"
    >
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" className="stroke-line" />
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${value} 100`}
          className={cn(value >= 100 ? "stroke-ok" : "stroke-brand")}
        />
      </svg>
      <span className="text-ink text-fine font-semibold tabular-nums">{value}%</span>
    </span>
  );
}

function LessonsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden>
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="border-line overflow-hidden rounded-2xl border">
          <Skeleton className="aspect-video w-full rounded-none" />
          <div className="flex flex-col gap-2 p-3">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <>
      <PageHeader title="Qo'llanma" />
      <AcademyBody className="flex flex-col gap-5">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-10 w-full max-w-md rounded-xl" />
        <LessonsSkeleton />
      </AcademyBody>
    </>
  );
}
