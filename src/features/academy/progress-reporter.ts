/**
 * Ko'rish jarayonini serverga yozish qoidasi (183 B.3-4, javob 194 §3).
 *
 * Server «ko'rildi» ni o'zi hal qiladi (`max_position ≥ 90 %` va
 * `watched ≥ 70 %`), sayt faqat haqiqatni aytadi:
 *   • `played_sec` — oldingi xabardan beri HAQIQATAN ijro etilgan soniyalar;
 *     o'tkazib yuborilgan (sudrab o'tilgan) qism kirmaydi;
 *   • bitta xabarda 60 dan ko'p emas (server ham kesadi);
 *   • ijro paytida har 15 soniya ijroda (`tick`), to'xtatilganda, o'tkazilganda,
 *     tugaganda va sahifadan chiqishda xabar ketadi;
 *   • `client_ts` har xabarda boshqacha — server takrorni ikkinchi marta
 *     hisoblamaydi.
 *
 * Tezlashtirilgan ijroda (2×) `tick` ijro soniyasi bo'yicha ketadi: 15 s
 * ijro 7,5 s da yig'iladi. Server bir xabarda «o'tgan vaqt + 5 s» dan
 * ko'pini qabul qilmaydi — tez-tez yuborilgan kichik xabarlar shu chegaraga
 * sig'adi va 2× da ko'rgan odam ham «ko'rildi» bo'ladi.
 */

export type ProgressKind = "tick" | "pause" | "seek" | "ended" | "leave";

export type ProgressEvent = {
  kind: ProgressKind;
  positionSec: number;
  playedSec: number;
  clientTs: string;
};

export const TICK_PLAYED_SEC = 15;
export const MAX_PLAYED_PER_EVENT = 60;
/** Ikki `timeupdate` orasidagi bundan katta sakrash — o'tkazish, ijro emas. */
const JUMP_TOLERANCE_SEC = 2.5;

export class ProgressTracker {
  private played = 0;
  private lastTime: number | null = null;
  private lastTs = 0;

  constructor(private readonly now: () => number = () => Date.now()) {}

  /**
   * Ijro paytidagi `timeupdate`. 15 soniya ijro yig'ilsa — `tick` xabari.
   * To'xtab turganda yoki sakrashda (o'tkazish) hech narsa yig'ilmaydi.
   */
  onTime(currentTime: number, playing: boolean, rate = 1): ProgressEvent | null {
    const previous = this.lastTime;
    this.lastTime = currentTime;
    if (!playing || previous === null) return null;
    const delta = currentTime - previous;
    if (delta > 0 && delta <= JUMP_TOLERANCE_SEC * Math.max(1, rate)) this.played += delta;
    if (this.played >= TICK_PLAYED_SEC) return this.flush("tick", currentTime);
    return null;
  }

  /** O'tkazish tugadi — o'tkazishgacha ijro etilgani ham shu xabarda. */
  onSeek(position: number): ProgressEvent {
    const event = this.flush("seek", position);
    this.lastTime = position;
    return event;
  }

  onPause(position: number): ProgressEvent {
    const event = this.flush("pause", position);
    this.lastTime = null;
    return event;
  }

  onEnded(position: number): ProgressEvent {
    const event = this.flush("ended", position);
    this.lastTime = null;
    return event;
  }

  onLeave(position: number): ProgressEvent {
    return this.flush("leave", position);
  }

  /** Ijro qayta boshlandi — oldingi joydan sakrash hisoblanmasin. */
  resetClock(position: number | null = null): void {
    this.lastTime = position;
  }

  private flush(kind: ProgressKind, position: number): ProgressEvent {
    // Butun soniyalar yuboriladi, kasr qismi keyingi xabarga o'tadi.
    const whole = Math.floor(this.played);
    const playedSec = Math.min(whole, MAX_PLAYED_PER_EVENT);
    this.played -= whole;
    return {
      kind,
      positionSec: Math.max(0, Math.floor(position)),
      playedSec,
      clientTs: this.nextTimestamp(),
    };
  }

  /** Har xabarda noyob vaqt — bir millisoniyada ikki xabar bo'lsa, biri suriladi. */
  private nextTimestamp(): string {
    const ts = Math.max(this.now(), this.lastTs + 1);
    this.lastTs = ts;
    return new Date(ts).toISOString();
  }
}

/**
 * Dars qayerdan boshlanadi (184 §4): oxirgi joydan 5 soniya orqaga; tugagan
 * yoki oxiriga yetgan dars — boshidan.
 */
export function resumePosition(progress: { positionSec: number; completed: boolean }, durationSec: number): number {
  if (progress.completed) return 0;
  const position = progress.positionSec;
  if (position <= 0) return 0;
  if (durationSec > 0 && position >= durationSec - 3) return 0;
  return Math.max(0, position - 5);
}
