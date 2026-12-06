"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Ovozli xabar yozish — Flutter versiyasidagi `chat_room_page.dart` ichidagi
 * `MediaRecorder` bilan ishlovchi qismning ko'chirmasi.
 *
 * Qo'shimcha kutubxona kerak emas: brauzerning o'z `MediaRecorder` API'si
 * ishlatiladi. Yozish tugagach tayyor `Blob` qaytadi va chat uni oddiy media
 * xabar sifatida yuboradi.
 */
export type VoiceRecorderState = {
  isRecording: boolean;
  /** Yozib olingan vaqt, soniyada. */
  seconds: number;
  isSupported: boolean;
  start: () => Promise<void>;
  /** Yozishni tugatib faylni qaytaradi; bekor qilinsa `null`. */
  stop: () => Promise<File | null>;
  cancel: () => void;
};

export function useVoiceRecorder(): VoiceRecorderState {
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelledRef = useRef(false);
  /** `getUserMedia` kutilayotgan payt — ikki marta bosish ikki mikrofon ochmasin. */
  const startingRef = useRef(false);
  /** Komponent hali ekrandami — ruxsat oynasi paytida chiqib ketilsa mikrofon yoqilib qolmasin. */
  const mountedRef = useRef(true);
  /** `stop()` kutayotgan va'da — bekor qilinsa ham u ochiq qolib ketmasin. */
  const pendingStopRef = useRef<((file: File | null) => void) | null>(null);

  const isSupported =
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  /** Mikrofon va taymerni to'liq bo'shatadi. */
  const cleanup = () => {
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    chunksRef.current = [];

    // `onstop` olib tashlandi — kutayotgan `stop()` endi hech qachon tugamaydi; `null` bilan yopamiz.
    const pendingStop = pendingStopRef.current;
    pendingStopRef.current = null;
    pendingStop?.(null);

    setIsRecording(false);
    setSeconds(0);
  };

  // Komponent yo'q qilinganda mikrofon ochiq qolmasin.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, []);

  const start = async () => {
    if (!isSupported || isRecording || startingRef.current) return;

    startingRef.current = true;
    let stream: MediaStream;
    try {
      // Rad etilsa (ruxsat yo'q, mikrofon band) — xato chaqiruvchiga o'tadi.
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } finally {
      startingRef.current = false;
    }
    // Ruxsat oynasi paytida chat almashdi yoki sahifadan chiqildi — mikrofonni darhol yopamiz.
    if (!mountedRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    streamRef.current = stream;
    chunksRef.current = [];
    cancelledRef.current = false;

    // Brauzer qo'llab-quvvatlaydigan birinchi formatni tanlaymiz.
    const mimeType = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ].find((type) => MediaRecorder.isTypeSupported(type));

    const recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType } : undefined,
    );

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };

    recorderRef.current = recorder;
    recorder.start();

    setIsRecording(true);
    setSeconds(0);
    timerRef.current = setInterval(
      () => setSeconds((current) => current + 1),
      1000,
    );
  };

  const stop = () =>
    new Promise<File | null>((resolve) => {
      const recorder = recorderRef.current;
      if (!recorder || recorder.state === "inactive") {
        cleanup();
        resolve(null);
        return;
      }

      pendingStopRef.current = resolve;
      recorder.onstop = () => {
        pendingStopRef.current = null;
        const cancelled = cancelledRef.current;
        // `audio/webm;codecs=opus` — fayl turi parametrsiz (server MIME tekshiradi).
        const type = (recorder.mimeType || "audio/webm").split(";")[0]!.trim();
        const chunks = chunksRef.current;

        recorderRef.current = null;
        cleanup();

        if (cancelled || chunks.length === 0) {
          resolve(null);
          return;
        }

        const blob = new Blob(chunks, { type });
        const extension = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        resolve(
          new File([blob], `ovoz-${Date.now()}.${extension}`, { type }),
        );
      };

      recorder.stop();
    });

  /*
   * Bekor qilish: ilgari faqat `recorder.stop()` chaqirilardi, `onstop` esa
   * faqat `stop()` ichida o'rnatilardi — mikrofon ochiq, holat «yozilmoqda»
   * da qolib ketardi. Endi darhol to'liq tozalanadi.
   */
  const cancel = () => {
    cancelledRef.current = true;
    cleanup();
  };

  return { isRecording, seconds, isSupported, start, stop, cancel };
}
