import { resolveMediaUrl } from "@/lib/api-constants";

import type { AcademyAspect, Rendition } from "../types";

/**
 * Pleyerning toza qoidalari — komponentsiz, testlanadi (184 §4, §10).
 */

// ── Media manzili ───────────────────────────────────────────────────────────

/**
 * Video havolasini saytning o'z hostidagi `/media/…` yo'liga o'tkazadi
 * (184 §3.4): nginx (prodda) va dev-proxy (dev'da) `/media/` ni backendga
 * uzatadi, shuning uchun `hls.js` ning `fetch` so'rovlariga CORS kerak emas.
 * Ro'yxat ichidagi nisbiy manzillar (`480/index.m3u8`, `seg_000.m4s`) ham
 * shu hostdan ketadi. `/media/` emas manzil — o'zgarmaydi.
 */
export function academyMediaUrl(url: string | null | undefined): string | null {
  const value = (url ?? "").trim();
  if (!value) return null;
  if (value.startsWith("/media/")) return value;
  try {
    const parsed = new URL(value);
    if (parsed.pathname.startsWith("/media/")) return `${parsed.pathname}${parsed.search}`;
  } catch {
    return value;
  }
  return value;
}

/**
 * Rasm (kadr, kadrlar varag'i) — saytdagi boshqa rasmlar kabi backend
 * hostidan: `<img>` va CSS fon uchun CORS kerak emas, konteyner nginx'idagi
 * `\.(jpe?g|png…)$` qoidasi esa `/media/…jpg` ni proxy'dan oldin ushlab
 * qoladi (statik fayl deb). Video (`.m3u8`, `.m4s`, `.vtt`) — `academyMediaUrl`.
 */
export function academyImageUrl(url: string | null | undefined): string | null {
  const value = (url ?? "").trim();
  return value ? resolveMediaUrl(value) : null;
}

// ── Sifat ───────────────────────────────────────────────────────────────────

/** Pog'ona nomi — qisqa tomon bo'yicha («720p», 9:16 da «540p»). */
export function renditionLabel(rendition: Pick<Rendition, "id" | "width" | "height">): string {
  const short = Math.min(rendition.width || Infinity, rendition.height || Infinity);
  if (Number.isFinite(short) && short > 0) return `${short}p`;
  return /^\d+$/.test(rendition.id) ? `${rendition.id}p` : rendition.id;
}

/** «Avto» yorlig'i hozirgi sifat bilan: «Avto (720p)». */
export function autoQualityLabel(current: string | null): string {
  return current ? `Avto (${current})` : "Avto";
}

/**
 * `hls.js` pog'onasini server pog'onasiga moslash — o'lcham bo'yicha
 * (`master.m3u8` dagi `RESOLUTION`). Topilmasa `-1` (avto).
 */
export function levelIndexFor(
  levels: readonly { width: number; height: number }[],
  rendition: Pick<Rendition, "width" | "height">,
): number {
  const exact = levels.findIndex((level) => level.width === rendition.width && level.height === rendition.height);
  if (exact >= 0) return exact;
  const short = Math.min(rendition.width, rendition.height);
  return levels.findIndex((level) => Math.min(level.width, level.height) === short);
}

// ── Tezlik ──────────────────────────────────────────────────────────────────

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export function rateLabel(rate: number): string {
  return `${String(rate).replace(".", ",")}×`;
}

/** `<` / `>` — qo'shni tezlik. */
export function stepRate(current: number, direction: 1 | -1): number {
  const index = PLAYBACK_RATES.findIndex((rate) => rate >= current - 0.001);
  const base = index < 0 ? PLAYBACK_RATES.length - 1 : index;
  const next = Math.min(PLAYBACK_RATES.length - 1, Math.max(0, base + direction));
  return PLAYBACK_RATES[next];
}

// ── Sekin internet ──────────────────────────────────────────────────────────

/** 4 soniya kutish — sifat pasayadi; 15 soniya — «Qayta urinish» taklifi. */
export const STALL_DOWNGRADE_MS = 4_000;
export const STALL_OFFER_MS = 15_000;

export type StallStage = "none" | "downgrade" | "offer";

export function stallStage(waitingSince: number | null, now: number): StallStage {
  if (waitingSince === null) return "none";
  const waited = now - waitingSince;
  if (waited >= STALL_OFFER_MS) return "offer";
  if (waited >= STALL_DOWNGRADE_MS) return "downgrade";
  return "none";
}

// ── Klaviatura ──────────────────────────────────────────────────────────────

export type PlayerAction =
  | { type: "toggle-play" }
  | { type: "seek-by"; seconds: number }
  | { type: "seek-percent"; percent: number }
  | { type: "volume-by"; delta: number }
  | { type: "toggle-mute" }
  | { type: "fullscreen" }
  | { type: "theater" }
  | { type: "captions" }
  | { type: "rate"; direction: 1 | -1 }
  | { type: "next" }
  | { type: "prev" }
  | { type: "close" };

/** Yozuv maydonida yorliqlar ishlamaydi (izoh yozayotganda «K» to'xtatmasin). */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== "string") return false;
  const element = target as HTMLElement;
  const tag = element.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || element.isContentEditable === true;
}

type KeyInput = Pick<KeyboardEvent, "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey" | "target">;

/**
 * Klaviatura xaritasi (184 §4). Ctrl/⌘/Alt bilan bosilgani — saytniki
 * (`⌘K`, `g → …`), pleyer tegmaydi.
 */
export function playerActionFor(event: KeyInput): PlayerAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (isTypingTarget(event.target)) return null;
  const key = event.key;
  if (event.shiftKey && (key === "N" || key === "n")) return { type: "next" };
  if (event.shiftKey && (key === "P" || key === "p")) return { type: "prev" };
  switch (key) {
    case " ":
    case "k":
    case "K":
      return { type: "toggle-play" };
    case "j":
    case "J":
      return { type: "seek-by", seconds: -10 };
    case "l":
    case "L":
      return { type: "seek-by", seconds: 10 };
    case "ArrowLeft":
      return { type: "seek-by", seconds: -5 };
    case "ArrowRight":
      return { type: "seek-by", seconds: 5 };
    case "ArrowUp":
      return { type: "volume-by", delta: 0.05 };
    case "ArrowDown":
      return { type: "volume-by", delta: -0.05 };
    case "m":
    case "M":
      return { type: "toggle-mute" };
    case "f":
    case "F":
      return { type: "fullscreen" };
    case "t":
    case "T":
      return { type: "theater" };
    case "c":
    case "C":
      return { type: "captions" };
    case "<":
    case ",":
      return { type: "rate", direction: -1 };
    case ">":
    case ".":
      return { type: "rate", direction: 1 };
    case "Escape":
      return { type: "close" };
    default:
      if (/^[0-9]$/.test(key)) return { type: "seek-percent", percent: Number(key) * 10 };
      return null;
  }
}

// ── Vaqt ────────────────────────────────────────────────────────────────────

/** «3:05», «1:02:07». */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = String(safe % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/** Davomiylik so'z bilan: «3 daq», «45 son», «1 soat 20 daq». */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return `${safe} son`;
  const minutes = Math.round(safe / 60);
  if (minutes < 60) return `${minutes} daq`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} soat ${rest} daq` : `${hours} soat`;
}

/** Hozirgi bob — vaqt bo'yicha oxirgi boshlangani. */
export function chapterAt<T extends { t: number }>(chapters: readonly T[], time: number): T | null {
  let current: T | null = null;
  for (const chapter of chapters) {
    if (chapter.t <= time + 0.01) current = chapter;
    else break;
  }
  return current;
}

// ── Kadrlar (storyboard) ────────────────────────────────────────────────────

export type StoryboardCue = { start: number; end: number; url: string; x: number; y: number; w: number; h: number };

function parseVttTime(value: string): number {
  const parts = value.trim().split(":").map(Number);
  if (parts.some((part) => Number.isNaN(part))) return Number.NaN;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/**
 * `storyboard.vtt` — har satrda rasm va `#xywh=x,y,w,h` (B.4.3). Nisbiy
 * rasm manzili VTT fayl manziliga nisbatan ochiladi.
 */
export function parseStoryboardVtt(text: string, vttUrl: string): StoryboardCue[] {
  const cues: StoryboardCue[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.includes("-->")) continue;
    const [from, to] = line.split("-->");
    const target = (lines[index + 1] ?? "").trim();
    const match = /^(.*)#xywh=(\d+),(\d+),(\d+),(\d+)$/.exec(target);
    if (!match) continue;
    const start = parseVttTime(from);
    const end = parseVttTime(to);
    if (Number.isNaN(start) || Number.isNaN(end)) continue;
    let url = match[1];
    try {
      url = new URL(match[1], new URL(vttUrl, "https://media.local/")).toString();
      if (url.startsWith("https://media.local/")) url = url.slice("https://media.local".length);
    } catch {
      // Manzil ochilmasa — o'zicha qoladi.
    }
    cues.push({
      start,
      end,
      url,
      x: Number(match[2]),
      y: Number(match[3]),
      w: Number(match[4]),
      h: Number(match[5]),
    });
  }
  return cues;
}

export function storyboardCueAt(cues: readonly StoryboardCue[], time: number): StoryboardCue | null {
  return cues.find((cue) => time >= cue.start && time < cue.end) ?? null;
}

export function isPortrait(aspect: AcademyAspect): boolean {
  return aspect === "9:16";
}
