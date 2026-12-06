import { api } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import type { ProgressEvent } from "./progress-reporter";
import {
  mapAcademyHome,
  mapAcademyLessonDetail,
  mapAcademyLessonPage,
  mapProgressResult,
  type AcademyHome,
  type AcademyLessonDetail,
  type AcademyLessonPage,
  type ProgressResult,
} from "./types";

/**
 * «Qo'llanma» tarmoq qatlami (183 B.3, javob 194 §3). Bitta umumiy yo'l
 * `/api/academy/…` — operator tokeni bilan. Kim nimani ko'rishini server
 * hal qiladi; ruxsat yo'q dars `404 not_found` (borligi bildirilmaydi).
 */

/** Bosh sahifa — `ETag` bilan: o'zgarmagan bo'lsa brauzer `304` dan oladi. */
export async function fetchAcademyHome(signal?: AbortSignal): Promise<AcademyHome> {
  const raw = await api.get<unknown>(ENDPOINTS.academyHome, {
    signal,
    fallbackError: "Darslarni yuklab bo'lmadi",
  });
  return mapAcademyHome(raw);
}

export type LessonListParams = {
  track?: string | null;
  section?: number | null;
  q?: string | null;
  /** Faqat ko'rilmaganlar. */
  unfinished?: boolean;
  /** Bitta sahifa hajmi — yo'nalish/bo'lim ro'yxati butunligicha olinadi. */
  limit?: number;
};

export async function fetchAcademyLessons(
  params: LessonListParams,
  signal?: AbortSignal,
): Promise<AcademyLessonPage> {
  const raw = await api.get<unknown>(ENDPOINTS.academyLessons, {
    searchParams: {
      track: params.track,
      section: params.section,
      q: params.q?.trim(),
      only: params.unfinished ? "unfinished" : undefined,
      limit: params.limit,
    },
    signal,
    fallbackError: "Darslarni yuklab bo'lmadi",
  });
  return mapAcademyLessonPage(raw);
}

/** Bitta dars — ochilganda serverda `is_new`/`is_updated` o'chadi. */
export async function fetchAcademyLesson(id: number, signal?: AbortSignal): Promise<AcademyLessonDetail> {
  const raw = await api.get<unknown>(ENDPOINTS.academyLesson(id), {
    signal,
    fallbackError: "Darsni yuklab bo'lmadi",
  });
  return mapAcademyLessonDetail(raw);
}

/**
 * Ko'rish jarayoni (B.3-4). `keepalive` — sahifadan chiqishda oxirgi xabar
 * ham yetib borsin. «Ko'rildi» ni server hal qiladi.
 */
export async function postAcademyProgress(
  id: number,
  event: ProgressEvent,
  options: { keepalive?: boolean } = {},
): Promise<ProgressResult> {
  const raw = await api.post<unknown>(ENDPOINTS.academyProgress(id), {
    json: {
      position_sec: event.positionSec,
      played_sec: event.playedSec,
      event: event.kind,
      client_ts: event.clientTs,
    },
    keepalive: options.keepalive,
    fallbackError: "Jarayon saqlanmadi",
  });
  return mapProgressResult(raw);
}

/** Bo'lim ochildi — menyudagi «yangi» soni nolga tushadi. */
export async function markAcademySeen(): Promise<void> {
  await api.post<unknown>(ENDPOINTS.academySeen, { fallbackError: "Belgilab bo'lmadi" });
}

/** «Bu dars foydali bo'ldimi?» — odam boshiga bitta, qayta yuborilsa almashadi. */
export async function sendAcademyFeedback(id: number, helpful: boolean, comment?: string): Promise<void> {
  const text = comment?.trim().slice(0, 500);
  await api.post<unknown>(ENDPOINTS.academyFeedback(id), {
    json: { helpful, ...(text ? { comment: text } : {}) },
    fallbackError: "Fikr yuborilmadi",
  });
}
