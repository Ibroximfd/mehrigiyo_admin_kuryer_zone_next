"use client";

import { AlertCircle, ArrowDown, Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { formatDuration } from "../display";

const BAR_COUNT = 36;
const SPEEDS = [1, 1.5, 2] as const;
const SEEK_STEP_SECONDS = 5;

/**
 * To'lqin ustunlari (0..1) — server to'lqini hali yo'q bo'lsa. Faylni o'qib
 * hisoblanmaydi (205 A3: mijozda audio dekodlash yo'q): manzildan barqaror
 * shakl chiqariladi, bitta xabar har ochilganda bir xil ko'rinadi.
 */
export function voiceWaveform(seed: string, count = BAR_COUNT): number[] {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  }
  return Array.from({ length: count }, (_, index) => {
    hash = Math.imul(hash ^ (hash >>> 13), 1597334677) >>> 0;
    const noise = (hash % 1000) / 1000;
    // Nutqqa o'xshasin: past-baland to'lqin, ustiga tasodifiy tebranish.
    const envelope = 0.55 + 0.45 * Math.sin((index / count) * Math.PI * 3 + (hash % 7));
    return Math.min(1, Math.max(0.16, 0.2 + 0.8 * noise * envelope));
  });
}

/**
 * Server hisoblagan to'lqin (205 A3: 64 ta butun son, 0..100) → ustunlar (0..1).
 * Ustunlar soniga moslab har bo'lakdan eng balandi olinadi va eng baland
 * ustunga nisbatan o'lchanadi — sokin yozuv ham ko'rinadigan shaklda chiqadi.
 * Bo'sh yoki hammasi nol — `null` (manzildan chiqarilgan shakl qoladi).
 */
export function serverWaveformBars(levels: readonly number[] | null | undefined, count = BAR_COUNT): number[] | null {
  if (!levels || levels.length === 0 || count <= 0) return null;
  const buckets = Array.from({ length: count }, (_, index) => {
    const start = Math.floor((index * levels.length) / count);
    const end = Math.max(start + 1, Math.floor(((index + 1) * levels.length) / count));
    let peak = 0;
    for (let at = start; at < end && at < levels.length; at += 1) peak = Math.max(peak, levels[at] ?? 0);
    return peak;
  });
  const top = Math.max(...buckets);
  if (!(top > 0)) return null;
  return buckets.map((value) => Math.min(1, Math.max(0.16, value / top)));
}

/** Sahifada bitta xabar ijro etiladi — yangisi boshlansa oldingisi to'xtaydi. */
let activeAudio: HTMLAudioElement | null = null;
/** Bu sessiyada tinglangan xabar qayta ochilganda ↓ emas, ▶ ko'rsatadi. */
const loadedSources = new Set<string>();

type Phase = "idle" | "loading" | "paused" | "playing" | "error";

/**
 * Ovozli xabar — Telegram uslubida: ↓ (yuklanmagan) → yuklash halqasi → ▶/⏸,
 * to'lqin bo'ylab o'tkazish, vaqt va tezlik. Ichida oddiy `<audio>`: manzil va
 * yuklash avvalgidek. Logist saytidagi `VoicePlayer` bilan bir xil.
 */
export function VoicePlayer({
  src,
  durationSeconds = null,
  waveform,
  mine = false,
  disabled = false,
  className,
}: {
  src: string;
  /** Server bergan davomiylik; `webm` da brauzer o'zi bilmasligi mumkin. */
  durationSeconds?: number | null;
  /** Server to'lqini (0..100); hali yo'q — manzildan barqaror shakl. */
  waveform?: readonly number[] | null;
  /** O'z xabarimiz — brend fon ustida. */
  mine?: boolean;
  /** Yuborilmoqda — ijro hali yo'q. */
  disabled?: boolean;
  className?: string;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [phase, setPhase] = useState<Phase>(() => (loadedSources.has(src) ? "paused" : "idle"));
  const [current, setCurrent] = useState(0);
  const [mediaDuration, setMediaDuration] = useState<number | null>(null);
  const [buffered, setBuffered] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const bars = useMemo(() => serverWaveformBars(waveform) ?? voiceWaveform(src), [waveform, src]);

  const duration = mediaDuration ?? (durationSeconds && durationSeconds > 0 ? durationSeconds : null);
  const progress = duration ? Math.min(1, current / duration) : 0;

  // Xabar ro'yxatdan chiqsa ovoz to'xtaydi.
  useEffect(() => {
    const element = audio.current;
    return () => {
      element?.pause();
      if (activeAudio === element) activeAudio = null;
    };
  }, []);

  const play = () => {
    const element = audio.current;
    if (!element) return;
    if (activeAudio && activeAudio !== element) activeAudio.pause();
    activeAudio = element;
    element.playbackRate = speed;
    if (phase === "idle" || phase === "error") setPhase("loading");
    element.play().catch((error: unknown) => {
      // AbortError — foydalanuvchi to'xtatdi yoki boshqasi boshlandi, xato emas.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPhase("error");
    });
  };

  const toggle = () => {
    if (phase === "playing" || phase === "loading") audio.current?.pause();
    else play();
  };

  const seekTo = (ratio: number) => {
    const element = audio.current;
    if (!element || !duration) return;
    const next = Math.max(0, Math.min(duration, ratio * duration));
    element.currentTime = next;
    setCurrent(next);
  };

  const seekFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0) seekTo((event.clientX - box.left) / box.width);
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    if (audio.current) audio.current.playbackRate = next;
  };

  const readBuffered = (element: HTMLAudioElement) => {
    if (!Number.isFinite(element.duration) || element.duration <= 0 || element.buffered.length === 0) return;
    setBuffered(Math.min(1, element.buffered.end(element.buffered.length - 1) / element.duration));
  };

  const started = phase === "playing" || phase === "paused";
  const Icon = phase === "error" ? AlertCircle : phase === "playing" ? Pause : started ? Play : ArrowDown;
  const label =
    phase === "error"
      ? "Ovozli xabarni qayta yuklash"
      : phase === "playing"
        ? "To'xtatish"
        : started
          ? "Ijro etish"
          : "Ovozli xabarni yuklash";
  const shown = phase === "playing" || current > 0 ? current : (duration ?? 0);
  const seekable = Boolean(duration) && !disabled;

  return (
    <div className={cn("flex w-64 max-w-full items-center gap-2.5", className)}>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={(event) => {
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) setMediaDuration(value);
        }}
        onDurationChange={(event) => {
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) setMediaDuration(value);
        }}
        onProgress={(event) => readBuffered(event.currentTarget)}
        onWaiting={() => setPhase("loading")}
        onPlaying={() => {
          loadedSources.add(src);
          setPhase("playing");
        }}
        onPause={() => setPhase((value) => (value === "idle" || value === "error" ? value : "paused"))}
        onEnded={(event) => {
          event.currentTarget.currentTime = 0;
          setCurrent(0);
          setPhase("paused");
        }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onError={() => setPhase("error")}
      />

      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={cn(
          "relative flex size-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60",
          mine
            ? "bg-brand-ink text-brand hover:bg-brand-ink/90 focus-visible:ring-brand-ink"
            : "bg-brand text-brand-ink hover:bg-brand/90 focus-visible:ring-brand",
        )}
      >
        <Icon className="size-5" fill={phase === "playing" || started ? "currentColor" : "none"} aria-hidden />
        {phase === "loading" ? <LoadRing value={buffered} /> : null}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div
          role="slider"
          tabIndex={seekable ? 0 : -1}
          aria-label="Ovozli xabar joyi"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration ?? 0)}
          aria-valuenow={Math.round(current)}
          aria-valuetext={formatDuration(current)}
          onPointerDown={(event) => {
            if (!seekable) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            seekFromPointer(event);
          }}
          onPointerMove={(event) => {
            if (event.buttons === 1 && seekable) seekFromPointer(event);
          }}
          onKeyDown={(event) => {
            if (!seekable || !duration) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const delta = event.key === "ArrowRight" ? SEEK_STEP_SECONDS : -SEEK_STEP_SECONDS;
            seekTo((current + delta) / duration);
          }}
          className={cn(
            "flex h-7 touch-none items-center gap-px rounded focus-visible:ring-2 focus-visible:outline-none",
            seekable ? "cursor-pointer" : "cursor-default",
            mine ? "focus-visible:ring-brand-ink" : "focus-visible:ring-brand",
          )}
        >
          {bars.map((height, index) => {
            const played = (index + 0.5) / bars.length <= progress;
            return (
              <span
                key={index}
                aria-hidden
                // Balandlik — hisoblangan qiymat, token emas.
                style={{ height: `${Math.round(height * 100)}%` }}
                className={cn(
                  "min-w-0.5 flex-1 rounded-full transition-colors",
                  mine ? (played ? "bg-brand-ink" : "bg-brand-ink/40") : played ? "bg-brand" : "bg-brand/30",
                )}
              />
            );
          })}
        </div>
        <div className={cn("flex items-center justify-between text-fine", mine ? "text-brand-ink/80" : "text-ink-muted")}>
          <span className="tabular">
            {phase === "error" ? "Yuklab bo'lmadi — qayta bosing" : duration || current > 0 ? formatDuration(shown) : "—"}
          </span>
          {started ? (
            <button
              type="button"
              onClick={cycleSpeed}
              aria-label={`Tezlik: ${speed}`}
              className={cn(
                "tabular rounded px-1.5 font-semibold transition-colors",
                mine ? "bg-brand-ink/20 hover:bg-brand-ink/30" : "bg-surface hover:bg-line",
              )}
            >
              {`${speed}x`}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Yuklash halqasi: bufer ma'lum bo'lsa — foizi, bo'lmasa aylanadi. */
function LoadRing({ value }: { value: number }) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const known = value > 0;
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 40"
      className={cn("pointer-events-none absolute inset-0 size-full -rotate-90", !known && "animate-spin")}
    >
      <circle
        cx="20"
        cy="20"
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - (known ? value : 0.25))}
        className="transition-[stroke-dashoffset] duration-200"
      />
    </svg>
  );
}
