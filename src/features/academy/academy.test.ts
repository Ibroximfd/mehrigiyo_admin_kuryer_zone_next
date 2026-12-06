import { describe, expect, it } from "vitest";

import {
  academyImageUrl,
  academyMediaUrl,
  autoQualityLabel,
  chapterAt,
  formatClock,
  formatDuration,
  levelIndexFor,
  parseStoryboardVtt,
  playerActionFor,
  rateLabel,
  renditionLabel,
  stallStage,
  stepRate,
  storyboardCueAt,
} from "./player/player-logic";
import { DEFAULT_PLAYER_PREFS, parsePlayerPrefs } from "./player/use-player-prefs";
import { MAX_PLAYED_PER_EVENT, ProgressTracker, resumePosition } from "./progress-reporter";
import {
  mapAcademyHome,
  mapAcademyLessonDetail,
  mapAcademyLessonPage,
  mapProgressResult,
  pickText,
  readAcademyPublished,
} from "./types";

describe("Qo'llanma — server javobini o'qish (javob 194)", () => {
  it("bosh sahifa: yo'nalishlar, davom ettirish, sonlar", () => {
    const home = mapAcademyHome({
      title: "Qo'llanma",
      title_ru: "Руководство",
      unseen_count: 3,
      totals: { lessons_total: 10, lessons_completed: 4, percent: 40, duration_sec_total: 1800 },
      continue: { lesson_id: 7, code: "S-03", title: "Lid ochish", position_sec: 95, duration_sec: 200, aspect: "16:9" },
      tracks: [
        {
          key: "seller",
          title: "Sotuvchi",
          is_own: true,
          partial: false,
          aspect: "16:9",
          lessons_total: 10,
          sections: [{ id: 2, title: "Boshlash", order: 1, has_new: true, lessons_total: 4 }],
        },
      ],
    });
    expect(home.unseenCount).toBe(3);
    expect(pickText(home.title, true)).toBe("Руководство");
    expect(home.totals.percent).toBe(40);
    expect(home.continueLesson?.lessonId).toBe(7);
    expect(home.tracks[0]?.isOwn).toBe(true);
    expect(home.tracks[0]?.sections[0]?.hasNew).toBe(true);
  });

  it("davom ettirish yo'q — `null`; ruscha nom bo'sh — o'zbekchasi", () => {
    const home = mapAcademyHome({ title: "Qo'llanma", continue: null, tracks: [] });
    expect(home.continueLesson).toBeNull();
    expect(pickText(home.title, true)).toBe("Qo'llanma");
  });

  it("dars: pog'onalar, kadrlar, subtitr; video tayyor emas — `playback: null`", () => {
    const detail = mapAcademyLessonDetail({
      id: 5,
      code: "S-01",
      section: { id: 2, title: "Boshlash", position: 1, lessons_total: 4 },
      next: { id: 6, title: "Keyingi", hls_url: "https://test.imorganic.uz/media/academy/6/master.m3u8" },
      prev: null,
      progress: { position_sec: 30, max_position_sec: 60, watched_sec: 50, percent: 25, completed: false },
      playback: {
        media_id: 11,
        duration_sec: 240,
        aspect: "16:9",
        hls_url: "https://test.imorganic.uz/media/academy/11/master.m3u8",
        mp4_url: null,
        renditions: [
          { id: "720", width: 1280, height: 720, url: "a/720.m3u8" },
          { id: "480", width: 854, height: 480, url: "" },
        ],
        storyboard: { vtt_url: "/media/academy/11/storyboard.vtt", interval_sec: 5 },
        captions: [{ lang: "uz", label: "O'zbekcha", url: "/media/academy/11/uz.vtt" }],
        chapters: [{ t: 0, title: "Kirish" }, { t: 60, title: "" }],
      },
    });
    expect(detail.sectionId).toBe(2);
    expect(detail.section?.lessonsTotal).toBe(4);
    expect(detail.next?.hlsUrl).toContain("master.m3u8");
    expect(detail.progress.maxPositionSec).toBe(60);
    expect(detail.playback?.renditions.map((item) => item.id)).toEqual(["720"]);
    expect(detail.playback?.storyboard?.intervalSec).toBe(5);
    expect(detail.playback?.chapters).toEqual([{ t: 0, title: "Kirish" }]);

    expect(mapAcademyLessonDetail({ id: 5, playback: { hls_url: "", mp4_url: null } }).playback).toBeNull();
    expect(mapAcademyLessonDetail({ id: 5 }).playback).toBeNull();
  });

  it("ro'yxat sahifasi va jarayon javobi", () => {
    const page = mapAcademyLessonPage({ results: [{ id: 1, section: { id: 3 }, is_new: true }] });
    expect(page.count).toBe(1);
    expect(page.results[0]?.sectionId).toBe(3);
    expect(page.results[0]?.isNew).toBe(true);

    const result = mapProgressResult({
      progress: { position_sec: 200, percent: 100, completed: true },
      section: { id: 3, lessons_total: 4, lessons_completed: 2, percent: 50 },
      totals: { lessons_total: 10, lessons_completed: 5, percent: 50 },
    });
    expect(result.progress.completed).toBe(true);
    expect(result.section?.lessonsCompleted).toBe(2);
    expect(result.totals?.percent).toBe(50);
  });

  it("soket hodisasi faqat o'z turida o'qiladi", () => {
    expect(readAcademyPublished({ type: "academy_lessons_published", count: 3, is_update: false })).toEqual({
      count: 3,
      isUpdate: false,
      title: "",
    });
    expect(readAcademyPublished({ type: "lead_created" })).toBeNull();
  });
});

describe("Qo'llanma — jarayonni serverga yozish (183 B.3-4)", () => {
  const clock = () => {
    let now = Date.parse("2026-12-05T10:00:00Z");
    return { tick: (ms: number) => (now += ms), now: () => now };
  };

  it("15 soniya haqiqiy ijrodan keyin `tick`", () => {
    const tracker = new ProgressTracker(clock().now);
    tracker.resetClock(0);
    let event = null;
    for (let time = 0.25; time <= 15; time += 0.25) event = tracker.onTime(time, true) ?? event;
    expect(event?.kind).toBe("tick");
    expect(event?.playedSec).toBe(15);
    expect(event?.positionSec).toBe(15);
  });

  it("sudrab o'tilgan qism ijro hisoblanmaydi", () => {
    const tracker = new ProgressTracker(clock().now);
    tracker.resetClock(0);
    tracker.onTime(1, true);
    tracker.onTime(120, true); // sakrash
    tracker.onTime(121, true);
    expect(tracker.onPause(121).playedSec).toBe(2);
  });

  it("2× tezlikda ham ijro sanaladi, to'xtab turganda — yo'q", () => {
    const tracker = new ProgressTracker(clock().now);
    tracker.resetClock(0);
    for (let time = 2; time <= 10; time += 2) tracker.onTime(time, true, 2);
    tracker.onTime(11, false, 2);
    expect(tracker.onPause(11).playedSec).toBe(10);
  });

  it("kasr qism keyingi xabarga o'tadi; `tick` 60 soniyadan oshmaydi", () => {
    const tracker = new ProgressTracker(clock().now);
    tracker.resetClock(0);
    tracker.onTime(1.5, true);
    expect(tracker.onSeek(1.5).playedSec).toBe(1);
    tracker.onTime(2, true);
    expect(tracker.onPause(2).playedSec).toBe(1);

    const fast = new ProgressTracker(clock().now);
    fast.resetClock(0);
    const ticks = [];
    for (let time = 2; time <= 120; time += 2) {
      const event = fast.onTime(time, true, 2);
      if (event) ticks.push(event.playedSec);
    }
    expect(ticks.length).toBeGreaterThan(0);
    expect(Math.max(...ticks)).toBeLessThanOrEqual(MAX_PLAYED_PER_EVENT);
  });

  it("har xabarda `client_ts` boshqacha (bir millisoniyada ham)", () => {
    const tracker = new ProgressTracker(() => 1_000);
    const first = tracker.onPause(1);
    const second = tracker.onSeek(5);
    expect(first.clientTs).not.toBe(second.clientTs);
  });

  it("davom ettirish joyi: 5 s orqaga; tugagan yoki oxiri — boshidan", () => {
    expect(resumePosition({ positionSec: 95, completed: false }, 200)).toBe(90);
    expect(resumePosition({ positionSec: 3, completed: false }, 200)).toBe(0);
    expect(resumePosition({ positionSec: 198, completed: false }, 200)).toBe(0);
    expect(resumePosition({ positionSec: 95, completed: true }, 200)).toBe(0);
    expect(resumePosition({ positionSec: 0, completed: false }, 200)).toBe(0);
  });
});

describe("Qo'llanma — pleyer qoidalari (184 §4)", () => {
  it("media manzili saytning o'z `/media/` yo'liga o'tadi", () => {
    expect(academyMediaUrl("https://test.imorganic.uz/media/academy/1/master.m3u8?t=1")).toBe(
      "/media/academy/1/master.m3u8?t=1",
    );
    expect(academyMediaUrl("/media/a.jpg")).toBe("/media/a.jpg");
    expect(academyMediaUrl("https://cdn.example/x.jpg")).toBe("https://cdn.example/x.jpg");
    expect(academyMediaUrl("")).toBeNull();
    expect(academyMediaUrl(null)).toBeNull();
  });

  it("rasm — backend hostidan (nginx `.jpg` qoidasi `/media/` dan oldin)", () => {
    expect(academyImageUrl("/media/academy/1/poster.jpg")).toMatch(/^https:\/\/.+\/media\/academy\/1\/poster\.jpg$/);
    expect(academyImageUrl("https://test.imorganic.uz/media/p.jpg")).toBe("https://test.imorganic.uz/media/p.jpg");
    expect(academyImageUrl(null)).toBeNull();
  });

  it("sifat nomi — qisqa tomon bo'yicha; avto — hozirgi sifat bilan", () => {
    expect(renditionLabel({ id: "720", width: 1280, height: 720 })).toBe("720p");
    expect(renditionLabel({ id: "540", width: 540, height: 960 })).toBe("540p");
    expect(renditionLabel({ id: "480", width: 0, height: 0 })).toBe("480p");
    expect(autoQualityLabel("720p")).toBe("Avto (720p)");
    expect(autoQualityLabel(null)).toBe("Avto");
  });

  it("`hls.js` pog'onasi o'lcham bo'yicha topiladi", () => {
    const levels = [
      { width: 854, height: 480 },
      { width: 1280, height: 720 },
      { width: 640, height: 360 },
    ];
    expect(levelIndexFor(levels, { width: 1280, height: 720 })).toBe(1);
    expect(levelIndexFor(levels, { width: 640, height: 362 })).toBe(-1);
    expect(levelIndexFor([{ width: 642, height: 360 }], { width: 640, height: 360 })).toBe(0);
  });

  it("tezlik: qadam va yorliq", () => {
    expect(stepRate(1, 1)).toBe(1.25);
    expect(stepRate(1, -1)).toBe(0.75);
    expect(stepRate(2, 1)).toBe(2);
    expect(stepRate(0.75, -1)).toBe(0.75);
    expect(rateLabel(1.25)).toBe("1,25×");
  });

  it("sekin internet bosqichlari", () => {
    expect(stallStage(null, 10_000)).toBe("none");
    expect(stallStage(0, 3_000)).toBe("none");
    expect(stallStage(0, 4_000)).toBe("downgrade");
    expect(stallStage(0, 15_000)).toBe("offer");
  });

  it("klaviatura xaritasi; yozuv maydoni va ⌘/Ctrl — tegmaydi", () => {
    const key = (value: string, extra: Partial<KeyboardEvent> = {}) =>
      playerActionFor({ key: value, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, target: null, ...extra });
    expect(key(" ")).toEqual({ type: "toggle-play" });
    expect(key("k")).toEqual({ type: "toggle-play" });
    expect(key("j")).toEqual({ type: "seek-by", seconds: -10 });
    expect(key("ArrowRight")).toEqual({ type: "seek-by", seconds: 5 });
    expect(key("7")).toEqual({ type: "seek-percent", percent: 70 });
    expect(key("N", { shiftKey: true })).toEqual({ type: "next" });
    expect(key(">", { shiftKey: true })).toEqual({ type: "rate", direction: 1 });
    expect(key("k", { metaKey: true })).toBeNull();
    expect(key("q")).toBeNull();
    const input = { tagName: "INPUT", isContentEditable: false } as unknown as EventTarget;
    expect(key("k", { target: input })).toBeNull();
  });

  it("vaqt va davomiylik", () => {
    expect(formatClock(185)).toBe("3:05");
    expect(formatClock(3727)).toBe("1:02:07");
    expect(formatClock(Number.NaN)).toBe("0:00");
    expect(formatDuration(45)).toBe("45 son");
    expect(formatDuration(180)).toBe("3 daq");
    expect(formatDuration(4800)).toBe("1 soat 20 daq");
    expect(formatDuration(3600)).toBe("1 soat");
  });

  it("hozirgi bob", () => {
    const chapters = [
      { t: 0, title: "Kirish" },
      { t: 60, title: "Forma" },
    ];
    expect(chapterAt(chapters, 30)?.title).toBe("Kirish");
    expect(chapterAt(chapters, 60)?.title).toBe("Forma");
    expect(chapterAt([], 10)).toBeNull();
  });

  it("kadrlar fayli: katak va nisbiy manzil", () => {
    const vtt = [
      "WEBVTT",
      "",
      "00:00:00.000 --> 00:00:05.000",
      "sb_000.jpg#xywh=0,0,160,90",
      "",
      "00:00:05.000 --> 00:00:10.000",
      "sb_000.jpg#xywh=160,0,160,90",
      "",
      "00:00:10.000 --> 00:00:15.000",
      "buzuq satr",
    ].join("\n");
    const cues = parseStoryboardVtt(vtt, "/media/academy/11/storyboard.vtt");
    expect(cues).toHaveLength(2);
    expect(cues[0]?.url).toBe("/media/academy/11/sb_000.jpg");
    expect(storyboardCueAt(cues, 7)?.x).toBe(160);
    expect(storyboardCueAt(cues, 20)).toBeNull();
  });

  it("tanlovlar: buzuq qiymat — sukut, chegaradan tashqari — kesiladi", () => {
    expect(parsePlayerPrefs(null)).toEqual(DEFAULT_PLAYER_PREFS);
    expect(parsePlayerPrefs("{buzuq")).toEqual(DEFAULT_PLAYER_PREFS);
    expect(parsePlayerPrefs(JSON.stringify({ rate: 3, volume: 4, quality: "480", theater: true }))).toEqual({
      ...DEFAULT_PLAYER_PREFS,
      rate: 1,
      volume: 1,
      quality: "480",
      theater: true,
    });
  });
});
