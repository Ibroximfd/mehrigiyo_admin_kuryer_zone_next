import {
  asArray,
  asBool,
  asInt,
  asNumber,
  asOptionalString,
  asRecord,
  asString,
  isRecord,
  type Json,
} from "@/lib/parse";

/**
 * «Qo'llanma» (hujjat 183 B.3, javob 194 §3) — video darsliklar.
 *
 * Sayt hech narsani hisoblamaydi va yashirmaydi: kim qaysi darsni ko'rishi,
 * tartib, foizlar va «ko'rildi» — hammasi serverdan. Bu yerda faqat
 * javobni o'qish.
 */

/** Video formati — pleyer shunga qarab chiziladi (saytlar 16:9, ilova 9:16). */
export type AcademyAspect = "16:9" | "9:16";

export function asAspect(value: unknown): AcademyAspect {
  return value === "9:16" ? "9:16" : "16:9";
}

/** Nom va tavsif ikki tilda: ruscha bo'sh bo'lsa o'zbekchasi (183 B.3). */
export type Bilingual = { uz: string; ru: string };

function bilingual(raw: Json, key: string): Bilingual {
  return { uz: asString(raw[key]), ru: asString(raw[`${key}_ru`]) };
}

/** Interfeys tiliga qarab matn: rus tilida `_ru`, bo'lmasa o'zbekchasi. */
export function pickText(text: Bilingual, russian: boolean): string {
  return russian && text.ru ? text.ru : text.uz;
}

export type AcademyTotals = {
  lessonsTotal: number;
  lessonsCompleted: number;
  percent: number;
  durationSecTotal: number;
};

function mapTotals(value: unknown): AcademyTotals {
  const raw = asRecord(value);
  return {
    lessonsTotal: asInt(raw.lessons_total),
    lessonsCompleted: asInt(raw.lessons_completed),
    percent: asInt(raw.percent),
    durationSecTotal: asInt(raw.duration_sec_total),
  };
}

/** «Davom ettirish» kartasi — oxirgi to'xtagan yoki navbatdagi dars. */
export type AcademyContinue = {
  lessonId: number;
  code: string;
  title: Bilingual;
  positionSec: number;
  durationSec: number;
  posterSmallUrl: string | null;
  aspect: AcademyAspect;
};

function mapContinue(value: unknown): AcademyContinue | null {
  if (!isRecord(value)) return null;
  const lessonId = asInt(value.lesson_id);
  if (lessonId <= 0) return null;
  return {
    lessonId,
    code: asString(value.code),
    title: bilingual(value, "title"),
    positionSec: asNumber(value.position_sec),
    durationSec: asNumber(value.duration_sec),
    posterSmallUrl: asOptionalString(value.poster_small_url),
    aspect: asAspect(value.aspect),
  };
}

export type AcademySectionSummary = AcademyTotals & {
  id: number;
  title: Bilingual;
  order: number;
  hasNew: boolean;
};

export type AcademyTrack = AcademyTotals & {
  key: string;
  title: Bilingual;
  /** Odamning o'z yo'nalishi — birinchi turadi va sukutda tanlanadi. */
  isOwn: boolean;
  /** To'liq emas: faqat dopusk ochgan darslar (183 B.2, 9-qoida). */
  partial: boolean;
  aspect: AcademyAspect;
  sections: AcademySectionSummary[];
};

function mapSectionSummary(value: unknown): AcademySectionSummary {
  const raw = asRecord(value);
  return {
    ...mapTotals(raw),
    id: asInt(raw.id),
    title: bilingual(raw, "title"),
    order: asInt(raw.order),
    hasNew: asBool(raw.has_new),
  };
}

function mapTrack(value: unknown): AcademyTrack {
  const raw = asRecord(value);
  return {
    ...mapTotals(raw),
    key: asString(raw.key),
    title: bilingual(raw, "title"),
    isOwn: asBool(raw.is_own),
    partial: asBool(raw.partial),
    aspect: asAspect(raw.aspect),
    sections: asArray(raw.sections).map(mapSectionSummary),
  };
}

/** `GET academy/` — bosh sahifa va menyudagi son (bitta so'rov). */
export type AcademyHome = {
  title: Bilingual;
  unseenCount: number;
  totals: AcademyTotals;
  continueLesson: AcademyContinue | null;
  /** Server tartibida: avval o'ziniki, keyin quyi rollarniki. */
  tracks: AcademyTrack[];
};

export function mapAcademyHome(value: unknown): AcademyHome {
  const raw = asRecord(value);
  return {
    title: bilingual(raw, "title"),
    unseenCount: asInt(raw.unseen_count),
    totals: mapTotals(raw.totals),
    continueLesson: mapContinue(raw.continue),
    tracks: asArray(raw.tracks).map(mapTrack),
  };
}

export type LessonProgress = {
  positionSec: number;
  /** Eng uzoq yetgan joy — server kamaytirmaydi. */
  maxPositionSec: number;
  watchedSec: number;
  percent: number;
  completed: boolean;
};

export function mapLessonProgress(value: unknown): LessonProgress {
  const raw = asRecord(value);
  return {
    positionSec: asNumber(raw.position_sec),
    maxPositionSec: asNumber(raw.max_position_sec),
    watchedSec: asNumber(raw.watched_sec),
    percent: asInt(raw.percent),
    completed: asBool(raw.completed),
  };
}

/** Ro'yxatdagi dars (`GET academy/lessons/`). */
export type AcademyLesson = {
  id: number;
  code: string;
  track: string;
  sectionId: number | null;
  order: number;
  title: Bilingual;
  summary: Bilingual;
  aspect: AcademyAspect;
  durationSec: number;
  posterUrl: string | null;
  posterSmallUrl: string | null;
  hasCaptions: boolean;
  /** Odam hali ochmagan. */
  isNew: boolean;
  /** Odam ko'rgan, lekin video yangilangan (`revision` oshgan). */
  isUpdated: boolean;
  /** Interfeys o'zgargan, video hali yangilanmagan. */
  isOutdated: boolean;
  recordedFor: string;
  tags: string[];
  progress: LessonProgress;
};

export function mapAcademyLesson(value: unknown): AcademyLesson {
  const raw = asRecord(value);
  const sectionId = asInt(raw.section_id ?? asRecord(raw.section).id);
  return {
    id: asInt(raw.id),
    code: asString(raw.code),
    track: asString(raw.track),
    sectionId: sectionId > 0 ? sectionId : null,
    order: asInt(raw.order),
    title: bilingual(raw, "title"),
    summary: bilingual(raw, "summary"),
    aspect: asAspect(raw.aspect),
    durationSec: asNumber(raw.duration_sec),
    posterUrl: asOptionalString(raw.poster_url),
    posterSmallUrl: asOptionalString(raw.poster_small_url),
    hasCaptions: asBool(raw.has_captions),
    isNew: asBool(raw.is_new),
    isUpdated: asBool(raw.is_updated),
    isOutdated: asBool(raw.is_outdated),
    recordedFor: asString(raw.recorded_for),
    tags: asArray(raw.tags).map((tag) => asString(tag)).filter(Boolean),
    progress: mapLessonProgress(raw.progress),
  };
}

export type AcademyLessonPage = { count: number; results: AcademyLesson[] };

export function mapAcademyLessonPage(value: unknown): AcademyLessonPage {
  const raw = asRecord(value);
  const results = asArray(raw.results).map(mapAcademyLesson);
  return { count: asInt(raw.count, results.length), results };
}

/** Qo'shni dars — «Oldingi» / «Keyingi» va oldindan yuklash. */
export type LessonNeighbor = {
  id: number;
  code: string;
  title: Bilingual;
  durationSec: number;
  posterSmallUrl: string | null;
  /** Keyingi darsni oldindan tayyorlash uchun (faqat `next` da). */
  hlsUrl: string | null;
};

function mapNeighbor(value: unknown): LessonNeighbor | null {
  if (!isRecord(value)) return null;
  const id = asInt(value.id);
  if (id <= 0) return null;
  return {
    id,
    code: asString(value.code),
    title: bilingual(value, "title"),
    durationSec: asNumber(value.duration_sec),
    posterSmallUrl: asOptionalString(value.poster_small_url),
    hlsUrl: asOptionalString(value.hls_url),
  };
}

/** Sifat pog'onasi — kattadan kichikka, 1080 yo'q (javob 194 §2). */
export type Rendition = { id: string; width: number; height: number; bitrate: number; url: string };

export type Chapter = { t: number; title: string };

export type Playback = {
  mediaId: number;
  revision: number;
  durationSec: number;
  width: number;
  height: number;
  aspect: AcademyAspect;
  hlsUrl: string;
  /** Zaxira fayl — HLS ishlamagan qurilma uchun. */
  mp4Url: string | null;
  posterUrl: string | null;
  posterSmallUrl: string | null;
  renditions: Rendition[];
  storyboard: { vttUrl: string; intervalSec: number } | null;
  /** Faqat o'zbekcha subtitr; yuklanmagan bo'lsa bo'sh. */
  captions: { lang: string; label: string; url: string }[];
  chapters: Chapter[];
  expiresAt: string | null;
};

function mapPlayback(value: unknown): Playback | null {
  if (!isRecord(value)) return null;
  const hlsUrl = asString(value.hls_url);
  const mp4Url = asOptionalString(value.mp4_url);
  if (!hlsUrl && !mp4Url) return null;
  const storyboard = asRecord(value.storyboard);
  const vttUrl = asString(storyboard.vtt_url);
  return {
    mediaId: asInt(value.media_id),
    revision: asInt(value.revision, 1),
    durationSec: asNumber(value.duration_sec),
    width: asInt(value.width),
    height: asInt(value.height),
    aspect: asAspect(value.aspect),
    hlsUrl,
    mp4Url,
    posterUrl: asOptionalString(value.poster_url),
    posterSmallUrl: asOptionalString(value.poster_small_url),
    renditions: asArray(value.renditions)
      .map((item) => {
        const raw = asRecord(item);
        return {
          id: asString(raw.id),
          width: asInt(raw.width),
          height: asInt(raw.height),
          bitrate: asInt(raw.bitrate),
          url: asString(raw.url),
        };
      })
      .filter((item) => item.url !== ""),
    storyboard: vttUrl ? { vttUrl, intervalSec: asInt(storyboard.interval_sec, 5) } : null,
    captions: asArray(value.captions)
      .map((item) => {
        const raw = asRecord(item);
        return { lang: asString(raw.lang, "uz"), label: asString(raw.label), url: asString(raw.url) };
      })
      .filter((item) => item.url !== ""),
    chapters: asArray(value.chapters)
      .map((item) => {
        const raw = asRecord(item);
        return { t: asNumber(raw.t), title: asString(raw.title) };
      })
      .filter((item) => item.title !== ""),
    expiresAt: asOptionalString(value.expires_at),
  };
}

export type LessonSectionInfo = {
  id: number;
  title: Bilingual;
  /** Bo'limning yo'nalishdagi o'rni (1 dan). */
  position: number;
  lessonsTotal: number;
};

/** Bitta dars — pleyer uchun (`GET academy/lessons/{id}/`). */
export type AcademyLessonDetail = AcademyLesson & {
  section: LessonSectionInfo | null;
  prev: LessonNeighbor | null;
  next: LessonNeighbor | null;
  /** `null` — dars bor, video hali tayyor emas («Video tayyorlanmoqda»). */
  playback: Playback | null;
};

export function mapAcademyLessonDetail(value: unknown): AcademyLessonDetail {
  const raw = asRecord(value);
  const section = isRecord(raw.section) ? raw.section : null;
  return {
    ...mapAcademyLesson(raw),
    section: section
      ? {
          id: asInt(section.id),
          title: bilingual(section, "title"),
          position: asInt(section.position),
          lessonsTotal: asInt(section.lessons_total),
        }
      : null,
    prev: mapNeighbor(raw.prev),
    next: mapNeighbor(raw.next),
    playback: mapPlayback(raw.playback),
  };
}

/** `POST progress/` javobi — sonlar shundan yangilanadi (sayt qo'shmaydi). */
export type ProgressResult = {
  progress: LessonProgress;
  section: (AcademyTotals & { id: number }) | null;
  totals: AcademyTotals | null;
};

export function mapProgressResult(value: unknown): ProgressResult {
  const raw = asRecord(value);
  const section = isRecord(raw.section) ? raw.section : null;
  return {
    progress: mapLessonProgress(raw.progress),
    section: section ? { ...mapTotals(section), id: asInt(section.id) } : null,
    totals: isRecord(raw.totals) ? mapTotals(raw.totals) : null,
  };
}

/** Soket hodisasi (194 §8): yangi yoki yangilangan darslar chop etildi. */
export type AcademyPublishedEvent = { count: number; isUpdate: boolean; title: string };

export function readAcademyPublished(value: unknown): AcademyPublishedEvent | null {
  const raw = asRecord(value);
  if (raw.type !== "academy_lessons_published") return null;
  return { count: asInt(raw.count), isUpdate: asBool(raw.is_update), title: asString(raw.title) };
}
