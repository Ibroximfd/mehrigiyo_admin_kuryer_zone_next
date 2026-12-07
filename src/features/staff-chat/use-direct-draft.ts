"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { sendDirectInput, sendFirstDirectMessage } from "./api";
import type { DirectTarget, FirstMessageInput } from "./direct-draft";
import { staffChatErrorMessage, staffFileProblem } from "./error-hints";
import { createPendingStaffMessage } from "./types";
import type { StaffChannel, StaffMessage, StaffOrderRef } from "./types";

/** Qoralama tugadi: kanal paydo bo'ldi va navbatdagi hamma xabar yetdi. */
export type DraftOpened = { channel: StaffChannel; messages: StaffMessage[] };

/*
 * Qoralama xonaning yozish maydonidagi, hali yuborilmagan matn (kanal id si
 * bo'yicha, sessiya xotirasida). Navbat tugab haqiqiy xonaga o'tilganda u
 * yo'qolmasin: matn yangi kanal id siga ko'chadi va o'sha xonaning maydoniga
 * tushadi. Logist saytida shu ishni `drafts.ts` (localStorage) qiladi.
 */
const composerTexts = new Map<number, string>();

/** Bo'sh matn — yozuv o'chiriladi. */
export function rememberComposerText(channelId: number, text: string): void {
  if (text.trim()) composerTexts.set(channelId, text);
  else composerTexts.delete(channelId);
}

/** O'qish (o'chirmaydi — `useState` boshlovchisi sof qolsin). */
export function peekComposerText(channelId: number): string {
  return composerTexts.get(channelId) ?? "";
}

/** Qoralama xona kanalga aylandi — matn haqiqiy kanalga o'tadi. */
export function moveComposerText(fromChannelId: number, toChannelId: number): void {
  const text = peekComposerText(fromChannelId);
  composerTexts.delete(fromChannelId);
  if (text && !peekComposerText(toChannelId)) composerTexts.set(toChannelId, text);
}

function inputOf(message: StaffMessage): FirstMessageInput | null {
  const box = message.outbox;
  if (!box) return null;
  return {
    text: message.text,
    file: box.file,
    fileName: box.fileName,
    duration: box.duration,
    orderId: box.orderId,
    clientId: box.clientId,
  };
}

function revokePreview(message: StaffMessage): void {
  if (message.file?.url.startsWith("blob:")) URL.revokeObjectURL(message.file.url);
}

/**
 * Qoralama lichka (205 A1.3): kanal hali yo'q, xabarlar navbat bilan ketadi.
 * Birinchisi `channels/direct/messages/` bilan kanalni ochadi, keyingilari
 * o'sha kanalga. Birinchi xabar o'tmasa — kanal yo'q, qolganlar kutadi
 * (qayta yuborish / o'chirish). Navbat bo'shagach `onOpened` — chaqiruvchi
 * kanalni keshga qo'yadi va haqiqiy xonaga o'tadi. Xona yopilib ketsa ham
 * ketayotgan xabar yo'qolmaydi: `mounted: false` bilan kesh baribir yangilanadi.
 * Logist saytidagi `use-direct-draft.ts` bilan bir xil.
 */
export function useDirectDraft({
  target,
  draftId,
  onOpened,
}: {
  target: DirectTarget;
  /** Qoralama xonasining vaqtinchalik (manfiy) kanal id si. */
  draftId: number;
  onOpened: (opened: DraftOpened, context: { mounted: boolean }) => void;
}) {
  const [items, setItems] = useState<StaffMessage[]>([]);
  const itemsRef = useRef<StaffMessage[]>([]);
  const channelRef = useRef<StaffChannel | null>(null);
  const sentRef = useRef<StaffMessage[]>([]);
  const running = useRef(false);
  const finished = useRef(false);
  const mounted = useRef(true);
  const onOpenedRef = useRef(onOpened);

  useEffect(() => {
    onOpenedRef.current = onOpened;
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Holat ref orqali — navbat yuruvchisi har doim oxirgi ro'yxatni ko'radi. */
  const update = useCallback((next: (current: StaffMessage[]) => StaffMessage[]) => {
    itemsRef.current = next(itemsRef.current);
    setItems(itemsRef.current);
  }, []);

  const patchItem = useCallback(
    (id: number, patch: (message: StaffMessage) => StaffMessage | null) =>
      update((current) =>
        current.flatMap((message) => {
          if (message.id !== id) return [message];
          const next = patch(message);
          return next ? [next] : [];
        }),
      ),
    [update],
  );

  const finishIfDone = useCallback(() => {
    const channel = channelRef.current;
    if (finished.current || !channel || itemsRef.current.length > 0) return;
    finished.current = true;
    onOpenedRef.current({ channel, messages: sentRef.current }, { mounted: mounted.current });
  }, []);

  const deliver = useCallback(
    async (item: StaffMessage): Promise<boolean> => {
      const input = inputOf(item);
      if (!input) return true;
      try {
        const known = channelRef.current;
        let message: StaffMessage;
        if (known) {
          message = await sendDirectInput(known.id, input);
        } else {
          const result = await sendFirstDirectMessage(target, input);
          channelRef.current = result.channel;
          message = result.message;
        }
        sentRef.current = [...sentRef.current, message];
        revokePreview(item);
        patchItem(item.id, () => null);
        return true;
      } catch (error) {
        const reason = staffChatErrorMessage(error, input.file ? "Fayl yuborishda xatolik" : "Xabar yuborilmadi");
        patchItem(item.id, (message) => ({
          ...message,
          pending: false,
          failed: true,
          outbox: message.outbox ? { ...message.outbox, error: reason } : message.outbox,
        }));
        toast.error(reason);
        return false;
      }
    },
    [target, patchItem],
  );

  /** Navbat ketma-ket: fayllar tanlangan tartibda, birinchisi kanalni ochadi. */
  const pump = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const next = itemsRef.current.find((message) => message.pending && !message.failed);
        if (!next) break;
        const delivered = await deliver(next);
        // Kanal hali yo'q — keyingilar birinchi xabar hal bo'lguncha kutadi.
        if (!delivered && !channelRef.current) break;
      }
    } finally {
      running.current = false;
    }
    finishIfDone();
  }, [deliver, finishIfDone]);

  /** `false` — fayl qabul qilinmadi (hajm, tur); sabab toast bilan aytildi. */
  const enqueue = useCallback(
    (input: { text: string; file?: File | null; duration?: number | null; order?: StaffOrderRef | null }) => {
      const file = input.file ?? null;
      if (file) {
        const problem = staffFileProblem(file);
        if (problem) {
          toast.error(problem);
          return false;
        }
      }
      const message = createPendingStaffMessage({
        channelId: draftId,
        text: input.text,
        file,
        duration: input.duration ?? null,
        replyTo: null,
        order: input.order ?? null,
      });
      update((current) => [...current, message]);
      void pump();
      return true;
    },
    [draftId, update, pump],
  );

  const retry = useCallback(
    (message: StaffMessage) => {
      const current = itemsRef.current.find((item) => item.id === message.id);
      if (!current?.failed) return;
      patchItem(message.id, (item) => ({
        ...item,
        pending: true,
        failed: false,
        outbox: item.outbox ? { ...item.outbox, error: null } : item.outbox,
      }));
      void pump();
    },
    [patchItem, pump],
  );

  const discard = useCallback(
    (message: StaffMessage) => {
      revokePreview(message);
      patchItem(message.id, () => null);
      void pump();
    },
    [patchItem, pump],
  );

  return { items, enqueue, retry, discard };
}
