"use client";

import type Hls from "hls.js";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import type { Playback } from "../types";

import { academyMediaUrl, levelIndexFor, renditionLabel } from "./player-logic";

/** Qaysi yo'l bilan o'ynayapti: `hls.js`, brauzerning o'z HLS i (Safari) yoki zaxira `mp4`. */
export type SourceMode = "hls" | "native" | "file";

/** Tarmoq xatosida o'zi qayta urinish soni (oraliq o'sib boradi). */
const NETWORK_RETRIES = 3;

type Options = {
  playback: Playback;
  /** Boshlanish joyi (soniya) — davom ettirish. */
  startAt: number;
  /** `"auto"` yoki pog'ona `id` si (`renditions[].id`). */
  quality: string;
};

export type HlsSource = {
  mode: SourceMode;
  /** Hozir o'ynayotgan sifat («720p») — «Avto (720p)» yorlig'i uchun. */
  levelLabel: string | null;
  /** Hech bir yo'l ishlamadi — «Qayta urinish». */
  failed: boolean;
  retry: () => void;
  /** Sekin internet: avto rejimda bir pog'ona pastga (184 §4). */
  stepDown: () => void;
};

function supportsNativeHls(video: HTMLVideoElement): boolean {
  return video.canPlayType("application/vnd.apple.mpegurl") !== "";
}

/**
 * Videoni manbaga ulaydi (184 §4): MSE bor brauzerda `hls.js` (dangasa
 * import — boshqa sahifalar og'irlashmaydi), iPhone Safari'da brauzerning
 * o'z HLS i, ikkisi ham bo'lmasa yoki xato takrorlansa — zaxira `mp4`.
 * Qo'lda sifat: `hls.js` da pog'ona, Safari'da manba pog'ona ro'yxatiga
 * almashtirilib, joyidan davom etadi.
 */
export function useHlsSource(videoRef: RefObject<HTMLVideoElement | null>, options: Options): HlsSource {
  const { playback, startAt, quality } = options;
  const [mode, setMode] = useState<SourceMode>("hls");
  const [levelLabel, setLevelLabel] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const hlsRef = useRef<Hls | null>(null);
  // Qayta ulanishda oxirgi joydan davom etish uchun.
  const resumeRef = useRef(startAt);
  // Manba ulanayotganda tanlangan sifat (effekt qayta ulanmasin).
  const qualityRef = useRef(quality);
  useEffect(() => {
    qualityRef.current = quality;
  }, [quality]);

  const hlsUrl = academyMediaUrl(playback.hlsUrl);
  const fileUrl = academyMediaUrl(playback.mp4Url);

  useEffect(() => {
    resumeRef.current = startAt;
  }, [startAt, playback.mediaId]);

  // Joyni eslab turish — qayta urinish yoki zaxiraga o'tishda shu yerdan.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const remember = () => {
      if (video.currentTime > 0) resumeRef.current = video.currentTime;
    };
    video.addEventListener("timeupdate", remember);
    return () => video.removeEventListener("timeupdate", remember);
  }, [videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const seekOnLoad = () => {
      const at = resumeRef.current;
      if (at > 0) video.currentTime = at;
    };

    const playFile = () => {
      hlsRef.current?.destroy();
      hlsRef.current = null;
      if (!fileUrl) {
        setFailed(true);
        return;
      }
      setMode("file");
      setLevelLabel(null);
      video.addEventListener("loadedmetadata", seekOnLoad, { once: true });
      video.src = fileUrl;
    };

    const onFileError = () => {
      if (video.src && fileUrl && video.src.endsWith(fileUrl)) setFailed(true);
    };
    video.addEventListener("error", onFileError);

    setFailed(false);

    if (mode === "file" || !hlsUrl) {
      playFile();
    } else if (supportsNativeHls(video) && !("MediaSource" in window)) {
      // iPhone Safari: MSE yo'q — brauzerning o'z HLS i.
      setMode("native");
      const rendition = playback.renditions.find((item) => item.id === qualityRef.current);
      video.addEventListener("loadedmetadata", seekOnLoad, { once: true });
      video.src = academyMediaUrl(rendition?.url) ?? hlsUrl;
    } else {
      void import("hls.js/light").then(({ default: HlsClass }) => {
        if (disposed) return;
        if (!HlsClass.isSupported()) {
          playFile();
          return;
        }
        const hls = new HlsClass({
          startPosition: resumeRef.current > 0 ? resumeRef.current : -1,
          // Pleyer o'lchamidan katta sifat yuklanmaydi; oldinga 30 s dan ko'p emas.
          capLevelToPlayerSize: true,
          maxBufferLength: 30,
          maxMaxBufferLength: 30,
        });
        hlsRef.current = hls;
        let networkFailures = 0;
        let mediaRecoveries = 0;

        hls.on(HlsClass.Events.MANIFEST_PARSED, () => {
          const rendition = playback.renditions.find((item) => item.id === qualityRef.current);
          if (rendition) hls.nextLevel = levelIndexFor(hls.levels, rendition);
        });
        hls.on(HlsClass.Events.LEVEL_SWITCHED, (_event, data) => {
          const level = hls.levels[data.level];
          setLevelLabel(level ? renditionLabel({ id: String(level.height), width: level.width, height: level.height }) : null);
        });
        hls.on(HlsClass.Events.FRAG_LOADED, () => {
          networkFailures = 0;
        });
        hls.on(HlsClass.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === HlsClass.ErrorTypes.NETWORK_ERROR && networkFailures < NETWORK_RETRIES) {
            networkFailures += 1;
            retryTimer = setTimeout(() => hls.startLoad(), 1000 * 2 ** (networkFailures - 1));
            return;
          }
          if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 2) {
            mediaRecoveries += 1;
            if (mediaRecoveries === 2) hls.swapAudioCodec();
            hls.recoverMediaError();
            return;
          }
          // Tiklab bo'lmadi — zaxira faylga.
          playFile();
        });

        setMode("hls");
        hls.loadSource(hlsUrl);
        hls.attachMedia(video);
      });
    }

    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      video.removeEventListener("error", onFileError);
      video.removeEventListener("loadedmetadata", seekOnLoad);
      hlsRef.current?.destroy();
      hlsRef.current = null;
      video.removeAttribute("src");
      video.load();
    };
    // `mode` faqat «file» ga o'tganda qayta ulaydi; sifat alohida effektda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoRef, hlsUrl, fileUrl, playback.mediaId, attempt, mode === "file"]);

  // Qo'lda sifat — `hls.js` da uzilishsiz, Safari'da manba almashadi.
  useEffect(() => {
    const video = videoRef.current;
    const hls = hlsRef.current;
    if (!video) return;
    const rendition = playback.renditions.find((item) => item.id === quality) ?? null;
    if (hls) {
      hls.nextLevel = rendition ? levelIndexFor(hls.levels, rendition) : -1;
      return;
    }
    if (mode !== "native" || !hlsUrl) return;
    const target = academyMediaUrl(rendition?.url) ?? hlsUrl;
    if (video.src.endsWith(target)) return;
    const at = video.currentTime;
    const wasPlaying = !video.paused;
    video.src = target;
    video.addEventListener(
      "loadedmetadata",
      () => {
        video.currentTime = at;
        if (wasPlaying) void video.play().catch(() => undefined);
      },
      { once: true },
    );
  }, [quality, mode, hlsUrl, playback.renditions, videoRef]);

  const retry = useCallback(() => {
    setFailed(false);
    setMode("hls");
    setAttempt((value) => value + 1);
  }, []);

  const stepDown = useCallback(() => {
    const hls = hlsRef.current;
    if (!hls || !hls.autoLevelEnabled) return;
    const current = hls.currentLevel;
    if (current > 0) hls.nextAutoLevel = current - 1;
  }, []);

  return { mode, levelLabel: mode === "hls" ? levelLabel : null, failed, retry, stepDown };
}
