"use client";

import {
  Captions,
  CaptionsOff,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RectangleHorizontal,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import { useIsClient } from "@/hooks/use-is-client";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { cn } from "@/lib/utils";

import { postAcademyProgress } from "../api";
import { ProgressTracker, resumePosition, type ProgressEvent } from "../progress-reporter";
import { pickText, type AcademyLessonDetail, type Playback, type ProgressResult } from "../types";

import { PlayerMenu } from "./player-menu";
import {
  academyImageUrl,
  academyMediaUrl,
  chapterAt,
  formatClock,
  isPortrait,
  playerActionFor,
  stallStage,
  stepRate,
  type PlayerAction,
} from "./player-logic";
import { SeekBar } from "./seek-bar";
import { useHlsSource } from "./use-hls";
import { usePlayerPrefs } from "./use-player-prefs";

/** Tashqaridan boshqarish — bob ro'yxatidan bosilganda shu joyga o'tish. */
export type PlayerHandle = { seekTo: (seconds: number) => void };

/** Boshqaruv qatori sichqoncha to'xtagach shuncha vaqtdan keyin yashirinadi. */
const CONTROLS_HIDE_MS = 2_500;
/** O'tkazishlar to'xtagach bitta xabar (sudrab o'tishda har qadamga emas). */
const SEEK_REPORT_DELAY_MS = 800;
/** Tugagach keyingi darsga o'tishdan oldingi sanoq. */
const NEXT_COUNTDOWN_SEC = 5;
/** Shu foizdan o'tgach keyingi dars ro'yxati oldindan yuklanadi. */
const PREFETCH_AT = 0.8;

const CONTROL =
  "text-rail-ink grid size-9 shrink-0 place-items-center rounded-lg outline-none transition-colors hover:bg-rail-ink/15 focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40";

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

/** Subtitr ko'rinishi — `<track>` ning o'zi videoda, holati shu yerda. */
function setCaptionsShown(video: HTMLVideoElement | null, shown: boolean) {
  const track = video?.textTracks[0];
  if (track) track.mode = shown ? "showing" : "hidden";
}

/**
 * «Qo'llanma» pleyeri (184 §4). Har dars uchun qaytadan quriladi
 * (`key={lesson.id}`): manba, jarayon hisobi va sanoq bir darsga tegishli.
 */
export function VideoPlayer({
  lesson,
  playback,
  russian,
  onNext,
  onPrev,
  onClose,
  onProgress,
  handleRef,
}: {
  lesson: AcademyLessonDetail;
  playback: Playback;
  russian: boolean;
  onNext: (() => void) | null;
  onPrev: (() => void) | null;
  onClose: () => void;
  onProgress: (result: ProgressResult) => void;
  handleRef?: Ref<PlayerHandle>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [prefs, updatePrefs] = usePlayerPrefs();
  const [startAt] = useState(() => resumePosition(lesson.progress, playback.durationSec));
  const source = useHlsSource(videoRef, { playback, startAt, quality: prefs.quality });
  const online = useOnlineStatus();
  const isClient = useIsClient();

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(startAt);
  const [duration, setDuration] = useState(playback.durationSec);
  const [buffered, setBuffered] = useState(0);
  const [waitingSince, setWaitingSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [active, setActive] = useState(true);
  const [overControls, setOverControls] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  // ── Jarayon serverga ──────────────────────────────────────────────────────
  const [tracker] = useState(() => new ProgressTracker());
  const startedRef = useRef(false);
  const positionRef = useRef(startAt);
  const prefetchedRef = useRef(false);
  const seekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerType = useRef<string>("mouse");
  const onProgressRef = useRef(onProgress);
  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  const report = useCallback(
    (event: ProgressEvent | null, keepalive = false) => {
      if (!event) return;
      void postAcademyProgress(lesson.id, event, { keepalive }).then(
        (result) => onProgressRef.current(result),
        // Bitta xabar yo'qolsa keyingisi joyni baribir yozadi.
        () => undefined,
      );
    },
    [lesson.id],
  );

  // Sahifadan chiqish va dars almashishi — oxirgi xabar `keepalive` bilan.
  useEffect(() => {
    const leave = () => {
      if (startedRef.current) report(tracker.onLeave(positionRef.current), true);
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      if (seekTimer.current) clearTimeout(seekTimer.current);
      leave();
    };
  }, [report, tracker]);

  // ── Tanlovlar videoga ─────────────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = prefs.volume;
    video.muted = prefs.muted;
    // Manba almashganda tezlik `defaultPlaybackRate` ga qaytadi — ikkalasi ham.
    video.defaultPlaybackRate = prefs.rate;
    video.playbackRate = prefs.rate;
  }, [prefs.volume, prefs.muted, prefs.rate, source.mode]);

  const caption = playback.captions[0] ?? null;
  useEffect(() => {
    setCaptionsShown(videoRef.current, prefs.captions);
  }, [prefs.captions, caption]);

  // ── Sekin internet (184 §4) ───────────────────────────────────────────────
  useEffect(() => {
    if (waitingSince === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [waitingSince]);
  const stall = online ? stallStage(waitingSince, now) : "none";
  const autoQuality = !playback.renditions.some((item) => item.id === prefs.quality);
  const { stepDown } = source;
  useEffect(() => {
    if (stall === "downgrade") stepDown();
  }, [stall, stepDown]);

  // Ulanish tiklandi — to'xtagan joydan davom etadi.
  const failedRef = useRef(source.failed);
  useEffect(() => {
    failedRef.current = source.failed;
  }, [source.failed]);
  const { retry } = source;
  useEffect(() => {
    const onOnline = () => {
      if (failedRef.current) retry();
      else if (startedRef.current && videoRef.current?.paused === false) void videoRef.current.play().catch(() => undefined);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [retry]);

  // ── Keyingi darsga sanoq ──────────────────────────────────────────────────
  useEffect(() => {
    if (countdown === null || !onNext) return;
    if (countdown <= 0) {
      onNext();
      return;
    }
    const timer = setTimeout(() => setCountdown((value) => (value === null ? null : value - 1)), 1_000);
    return () => clearTimeout(timer);
  }, [countdown, onNext]);

  // ── To'liq ekran ──────────────────────────────────────────────────────────
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    const video = videoRef.current as FullscreenVideo | null;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (container?.requestFullscreen) {
      void container.requestFullscreen().catch(() => undefined);
    } else {
      // iPhone: faqat videoning o'zi to'liq ekranga chiqadi.
      video?.webkitEnterFullscreen?.();
    }
  }, []);

  // ── Amallar ───────────────────────────────────────────────────────────────
  const showFlash = (text: string) => {
    setFlash(text);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 700);
  };

  const poke = () => {
    setActive(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setActive(false), CONTROLS_HIDE_MS);
  };

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      setCountdown(null);
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  const seekTo = (seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const limit = Number.isFinite(video.duration) ? video.duration : duration;
    video.currentTime = Math.min(Math.max(0, seconds), Math.max(0, limit - 0.25));
    setTime(video.currentTime);
    setCountdown(null);
  };

  useImperativeHandle(handleRef, () => ({ seekTo }));

  const setVolume = (volume: number) => updatePrefs({ volume: Math.min(1, Math.max(0, volume)), muted: volume <= 0 });

  const run = (action: PlayerAction) => {
    const video = videoRef.current;
    switch (action.type) {
      case "toggle-play":
        togglePlay();
        break;
      case "seek-by":
        if (video) seekTo(video.currentTime + action.seconds);
        showFlash(`${action.seconds > 0 ? "+" : "−"}${Math.abs(action.seconds)} s`);
        break;
      case "seek-percent":
        seekTo((duration * action.percent) / 100);
        break;
      case "volume-by": {
        const next = Math.round(((prefs.muted ? 0 : prefs.volume) + action.delta) * 100) / 100;
        setVolume(next);
        showFlash(`${Math.round(Math.min(1, Math.max(0, next)) * 100)} %`);
        break;
      }
      case "toggle-mute":
        updatePrefs({ muted: !prefs.muted, volume: prefs.volume > 0 ? prefs.volume : 1 });
        break;
      case "fullscreen":
        toggleFullscreen();
        break;
      case "theater":
        if (!fullscreen) updatePrefs({ theater: !prefs.theater });
        break;
      case "captions":
        if (caption) updatePrefs({ captions: !prefs.captions });
        break;
      case "rate": {
        const rate = stepRate(prefs.rate, action.direction);
        updatePrefs({ rate });
        showFlash(`${rate}×`);
        break;
      }
      case "next":
        onNext?.();
        break;
      case "prev":
        onPrev?.();
        break;
      case "close":
        if (!fullscreen) onClose();
        break;
    }
  };

  // Klaviatura: oyna darajasida, lekin menyu/oyna/yozuv maydoni ichida emas.
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('[role="menu"],[role="dialog"],[role="listbox"],[role="alertdialog"]')) return;
      if ((event.key === " " || event.key === "Enter") && target?.closest("button,a,[role='slider']")) return;
      const action = playerActionFor(event);
      if (!action) return;
      event.preventDefault();
      runRef.current(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── Video hodisalari ──────────────────────────────────────────────────────
  const readBuffered = (video: HTMLVideoElement) => {
    const ranges = video.buffered;
    for (let index = 0; index < ranges.length; index += 1) {
      if (ranges.start(index) <= video.currentTime + 0.5 && ranges.end(index) >= video.currentTime) {
        return ranges.end(index);
      }
    }
    return 0;
  };

  const next = lesson.next;
  const onTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    positionRef.current = video.currentTime;
    setTime(video.currentTime);
    setBuffered(readBuffered(video));
    report(tracker.onTime(video.currentTime, !video.paused && !video.seeking, video.playbackRate));
    const total = Number.isFinite(video.duration) ? video.duration : duration;
    if (!prefetchedRef.current && next?.hlsUrl && total > 0 && video.currentTime / total >= PREFETCH_AT) {
      prefetchedRef.current = true;
      const url = academyMediaUrl(next.hlsUrl);
      // Faqat ro'yxat — keyingi dars bosilganda bir zumda boshlanadi.
      if (url) void fetch(url, { priority: "low" } as RequestInit).catch(() => undefined);
    }
  };

  const onSeeked = () => {
    const video = videoRef.current;
    if (!video || !startedRef.current) return;
    if (seekTimer.current) clearTimeout(seekTimer.current);
    seekTimer.current = setTimeout(() => {
      seekTimer.current = null;
      report(tracker.onSeek(positionRef.current));
    }, SEEK_REPORT_DELAY_MS);
  };

  const portrait = isPortrait(playback.aspect);
  const showControls = active || overControls || !playing;
  const chapter = chapterAt(playback.chapters, time);
  const smallest = playback.renditions.at(-1) ?? null;
  const VolumeIcon = prefs.muted || prefs.volume === 0 ? VolumeX : prefs.volume < 0.5 ? Volume1 : Volume2;
  const pipSupported = isClient && document.pictureInPictureEnabled === true;
  const waiting = waitingSince !== null && playing;

  return (
    <div
      ref={containerRef}
      className={cn(
        "group/player bg-rail text-rail-ink relative isolate overflow-hidden select-none",
        portrait ? "mx-auto aspect-9/16 w-full max-w-sm rounded-2xl" : "aspect-video w-full rounded-2xl",
        fullscreen && "rounded-none",
        !showControls && "cursor-none",
      )}
      onPointerMove={poke}
      onPointerDown={(event) => {
        pointerType.current = event.pointerType;
        poke();
      }}
    >
      <video
        ref={videoRef}
        className="size-full object-contain"
        poster={academyImageUrl(playback.posterUrl) ?? undefined}
        autoPlay
        playsInline
        preload="auto"
        onClick={() => {
          // Telefonda birinchi teginish — boshqaruvni ko'rsatadi, to'xtatmaydi.
          if (pointerType.current === "touch" && !active) return;
          togglePlay();
        }}
        onDoubleClick={toggleFullscreen}
        onPlay={() => {
          const video = videoRef.current;
          startedRef.current = true;
          setPlaying(true);
          setEnded(false);
          tracker.resetClock(video?.currentTime ?? null);
          poke();
        }}
        onPause={() => {
          const video = videoRef.current;
          setPlaying(false);
          if (video && !video.ended && startedRef.current) report(tracker.onPause(video.currentTime));
        }}
        onTimeUpdate={onTimeUpdate}
        onSeeked={onSeeked}
        onProgress={() => {
          const video = videoRef.current;
          if (video) setBuffered(readBuffered(video));
        }}
        onDurationChange={() => {
          const video = videoRef.current;
          if (video && Number.isFinite(video.duration) && video.duration > 0) setDuration(video.duration);
        }}
        onWaiting={() => setWaitingSince((value) => value ?? Date.now())}
        onPlaying={() => setWaitingSince(null)}
        onCanPlay={() => setWaitingSince(null)}
        onEnded={() => {
          const video = videoRef.current;
          setEnded(true);
          setPlaying(false);
          setWaitingSince(null);
          report(tracker.onEnded(video?.duration ?? duration));
          if (onNext) setCountdown(NEXT_COUNTDOWN_SEC);
        }}
      >
        {caption ? (
          <track
            kind="subtitles"
            src={academyMediaUrl(caption.url) ?? undefined}
            srcLang={caption.lang || "uz"}
            label={caption.label || "O'zbekcha"}
            default={prefs.captions}
          />
        ) : null}
      </video>

      {/* Markazdagi holatlar: kutish, katta «ijro», bir zumlik belgi. */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        {waiting && stall !== "offer" ? (
          <LoaderCircle aria-hidden className="text-rail-ink size-12 animate-spin opacity-90" />
        ) : null}
        {!playing && !ended && !source.failed && !waiting ? (
          <button
            type="button"
            aria-label="Ijro etish"
            onClick={togglePlay}
            className="bg-rail/70 text-rail-ink hover:bg-brand pointer-events-auto grid size-16 place-items-center rounded-full shadow-e3 backdrop-blur-sm transition-colors focus-visible:ring-2 focus-visible:ring-brand outline-none"
          >
            <Play aria-hidden className="ml-1 size-7 fill-current" />
          </button>
        ) : null}
        {flash ? (
          <span className="bg-rail/80 text-dense absolute top-6 rounded-lg px-3 py-1.5 font-semibold tabular-nums shadow-e2">
            {flash}
          </span>
        ) : null}
      </div>

      {stall === "downgrade" && autoQuality && waiting ? (
        <p
          role="status"
          className="bg-rail/85 text-meta absolute top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 shadow-e2"
        >
          Internet sekin — sifat pasaytirildi
        </p>
      ) : null}

      {!online ? (
        <p
          role="status"
          className="bg-rail/85 text-meta absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1 shadow-e2"
        >
          <WifiOff aria-hidden className="size-3.5" />
          Internet yo&apos;q — ulanish tiklanganda davom etadi
        </p>
      ) : null}

      {source.failed || (stall === "offer" && waiting) ? (
        <Overlay>
          <p className="text-base font-semibold">
            {source.failed ? "Videoni yuklab bo'lmadi" : "Video sekin yuklanmoqda"}
          </p>
          <p className="text-rail-ink-muted text-dense max-w-xs text-center">
            {source.failed
              ? "Internetni tekshirib, qayta urinib ko'ring."
              : "Internet sekin. Past sifatda davom ettirsangiz, to'xtashlar kamayadi."}
          </p>
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            <OverlayButton primary onClick={retry}>
              <RotateCcw aria-hidden className="size-4" />
              Qayta urinish
            </OverlayButton>
            {smallest && prefs.quality !== smallest.id ? (
              <OverlayButton
                onClick={() => {
                  updatePrefs({ quality: smallest.id });
                  if (source.failed) retry();
                }}
              >
                {source.failed ? "Past sifatda ochish" : "Past sifatda davom etish"}
              </OverlayButton>
            ) : null}
          </div>
        </Overlay>
      ) : null}

      {ended ? (
        <Overlay>
          {next && countdown !== null ? (
            <>
              <p className="text-rail-ink-muted text-meta tracking-wide uppercase">Keyingi dars</p>
              <p className="max-w-sm text-center text-base font-semibold" data-no-translit>
                {pickText(next.title, russian)}
              </p>
              <p className="text-rail-ink-muted text-dense tabular-nums">{`${countdown} soniyadan keyin boshlanadi`}</p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                <OverlayButton primary onClick={() => onNext?.()}>
                  <SkipForward aria-hidden className="size-4" />
                  Hozir ko&apos;rish
                </OverlayButton>
                <OverlayButton onClick={() => setCountdown(null)}>Bekor qilish</OverlayButton>
              </div>
            </>
          ) : (
            <>
              <p className="text-base font-semibold">{next ? "Dars tugadi" : "Bo'lim tugadi"}</p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                <OverlayButton primary={!next} onClick={togglePlay}>
                  <RotateCcw aria-hidden className="size-4" />
                  Qayta ko&apos;rish
                </OverlayButton>
                {next ? (
                  <OverlayButton primary onClick={() => onNext?.()}>
                    <SkipForward aria-hidden className="size-4" />
                    Keyingi dars
                  </OverlayButton>
                ) : null}
              </div>
            </>
          )}
        </Overlay>
      ) : null}

      {/* Boshqaruv qatori. */}
      <div
        className={cn(
          "from-rail/95 via-rail/60 absolute inset-x-0 bottom-0 bg-linear-to-t to-transparent px-3 pt-10 pb-2 transition-opacity duration-200",
          showControls ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onPointerEnter={() => setOverControls(true)}
        onPointerLeave={() => setOverControls(false)}
      >
        <SeekBar
          duration={duration}
          time={time}
          buffered={buffered}
          chapters={playback.chapters}
          storyboardUrl={playback.storyboard?.vttUrl ?? null}
          onSeek={seekTo}
        />
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label={playing ? "To'xtatish" : "Ijro etish"}
            title={playing ? "To'xtatish (K)" : "Ijro etish (K)"}
            onClick={togglePlay}
            className={CONTROL}
          >
            {playing ? (
              <Pause aria-hidden className="size-5 fill-current" />
            ) : (
              <Play aria-hidden className="size-5 fill-current" />
            )}
          </button>
          {onPrev ? (
            <button type="button" aria-label="Oldingi dars" title="Oldingi dars (Shift+P)" onClick={onPrev} className={CONTROL}>
              <SkipBack aria-hidden className="size-5" />
            </button>
          ) : null}
          {onNext ? (
            <button type="button" aria-label="Keyingi dars" title="Keyingi dars (Shift+N)" onClick={onNext} className={CONTROL}>
              <SkipForward aria-hidden className="size-5" />
            </button>
          ) : null}

          <div className="group/volume flex items-center">
            <button
              type="button"
              aria-label={prefs.muted ? "Ovozni yoqish" : "Ovozni o'chirish"}
              title={prefs.muted ? "Ovozni yoqish (M)" : "Ovozni o'chirish (M)"}
              onClick={() => run({ type: "toggle-mute" })}
              className={CONTROL}
            >
              <VolumeIcon aria-hidden className="size-5" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              aria-label="Ovoz balandligi"
              value={prefs.muted ? 0 : prefs.volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              className={cn(
                "accent-brand h-1 w-0 cursor-pointer opacity-0 transition-[width,opacity] duration-200",
                "group-hover/volume:w-20 group-hover/volume:opacity-100 focus-visible:w-20 focus-visible:opacity-100",
                portrait && "hidden",
              )}
            />
          </div>

          <span className="text-dense ml-1.5 shrink-0 tabular-nums">
            {formatClock(time)} <span className="text-rail-ink-muted">/ {formatClock(duration)}</span>
          </span>
          {chapter && !portrait ? (
            <span className="text-rail-ink-muted text-dense ml-2 truncate" data-no-translit>
              · {chapter.title}
            </span>
          ) : null}

          <span className="flex-1" />

          {caption ? (
            <button
              type="button"
              aria-label="Subtitr"
              aria-pressed={prefs.captions}
              title="Subtitr (C)"
              onClick={() => run({ type: "captions" })}
              className={cn(CONTROL, prefs.captions && "text-brand")}
            >
              {prefs.captions ? (
                <Captions aria-hidden className="size-5" />
              ) : (
                <CaptionsOff aria-hidden className="size-5" />
              )}
            </button>
          ) : null}
          <PlayerMenu
            renditions={source.mode === "file" ? [] : playback.renditions}
            quality={prefs.quality}
            levelLabel={source.levelLabel}
            rate={prefs.rate}
            onQuality={(quality) => updatePrefs({ quality })}
            onRate={(rate) => updatePrefs({ rate })}
            buttonClass={CONTROL}
          />
          {!fullscreen && !portrait ? (
            <button
              type="button"
              aria-label="Kino rejimi"
              aria-pressed={prefs.theater}
              title="Kino rejimi (T)"
              onClick={() => run({ type: "theater" })}
              className={cn(CONTROL, "max-lg:hidden", prefs.theater && "text-brand")}
            >
              <RectangleHorizontal aria-hidden className="size-5" />
            </button>
          ) : null}
          {pipSupported ? (
            <button
              type="button"
              aria-label="Kichik oyna"
              title="Kichik oyna"
              onClick={() => {
                const video = videoRef.current;
                if (!video) return;
                if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => undefined);
                else void video.requestPictureInPicture().catch(() => undefined);
              }}
              className={CONTROL}
            >
              <PictureInPicture2 aria-hidden className="size-5" />
            </button>
          ) : null}
          <button
            type="button"
            aria-label={fullscreen ? "To'liq ekrandan chiqish" : "To'liq ekran"}
            title={fullscreen ? "To'liq ekrandan chiqish (F)" : "To'liq ekran (F)"}
            onClick={toggleFullscreen}
            className={CONTROL}
          >
            {fullscreen ? <Minimize aria-hidden className="size-5" /> : <Maximize aria-hidden className="size-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-rail/85 absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-6 backdrop-blur-sm">
      {children}
    </div>
  );
}

function OverlayButton({
  primary = false,
  onClick,
  children,
}: {
  primary?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "text-dense inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand",
        primary ? "bg-brand text-brand-ink hover:bg-brand-hover" : "bg-rail-ink/12 text-rail-ink hover:bg-rail-ink/20",
      )}
    >
      {children}
    </button>
  );
}
