"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { queryKeys } from "@/lib/query-keys";

import {
  deleteStaffMessage,
  editStaffMessage,
  fetchStaffMessages,
  markStaffChannelRead,
  sendStaffFile,
  sendStaffMessage,
} from "./api";
import { clearChannelUnread, flattenMessages, markDeletedIn, patchMessage, updateMessages, upsertServerMessage } from "./cache";
import type { MessagesData } from "./cache";
import { lastServerMessageId, mergeTimeline } from "./display";
import { isFileTooLargeError, staffChatErrorMessage, staffFileProblem } from "./error-hints";
import { isViewingChannel, setOpenChannelId } from "./live";
import { createReadMarker } from "./read-marker";
import { refreshChatCounts, syncChannelPreview } from "./realtime";
import { createPendingStaffMessage } from "./types";
import type { StaffMessage, StaffOrderRef } from "./types";

function revokePreview(message: StaffMessage): void {
  if (message.file?.url.startsWith("blob:")) URL.revokeObjectURL(message.file.url);
}

/**
 * Bitta xona (lichka yoki kuryerlar guruhi): tarix (sahifalab, `before_id`), yuborish navbati, tahrir,
 * o'chirish va o'qildi kursori. Server lentasi — TanStack keshi (soket uni
 * joyida yangilaydi); yuborilayotgan nusxalar — shu xonaning holati: kesh
 * qayta so'ralsa ham ular yo'qolmaydi.
 */
export function useChatRoom(channelId: number) {
  const queryClient = useQueryClient();
  const [outbox, setOutbox] = useState<StaffMessage[]>([]);
  const outboxRef = useRef(outbox);
  // Kanal almashsa — yangi kursor (xona `key` bilan qayta tug'iladi, bu esa zaxira).
  const readMarker = useMemo(
    () =>
      createReadMarker((messageId) =>
        markStaffChannelRead(channelId, messageId).then(() => refreshChatCounts(queryClient)),
      ),
    [channelId, queryClient],
  );

  useEffect(() => {
    outboxRef.current = outbox;
  }, [outbox]);

  const messages = useInfiniteQuery({
    queryKey: queryKeys.staffChatMessages(channelId),
    queryFn: ({ pageParam, signal }) => fetchStaffMessages(channelId, { beforeId: pageParam, signal }),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.hasMore && last.oldestId ? last.oldestId : undefined),
    // Lenta soket bilan yangilanadi; qayta ulanishda kesh butunlay yangilanadi.
    staleTime: 60_000,
  });

  /*
   * Har ochilishda tarix serverdan bir marta qayta so'raladi (§15), kesh
   * «yangi» bo'lsa ham: yopiq kanalga soket xabarning o'zini bermaydi, 60
   * soniyalik `staleTime` ichida qayta ochilgan chatda eski kesh turardi —
   * «o'qildi» eski id bilan ketar, logistda ✓✓ chiqmasdi. Kesh darhol
   * ko'rinadi; yangi sahifa kelgach kursor eng oxirgi xabarga suriladi.
   * So'rov allaqachon ketgan bo'lsa `cancelRefetch: false` ikkinchisini yubormaydi.
   */
  const refetchMessages = messages.refetch;
  useEffect(() => {
    void refetchMessages({ cancelRefetch: false });
  }, [channelId, refetchMessages]);

  const server = useMemo(() => flattenMessages(messages.data as MessagesData | undefined), [messages.data]);
  const timeline = useMemo(() => mergeTimeline(server, outbox), [server, outbox]);
  const lastId = useMemo(() => lastServerMessageId(server), [server]);

  // Soket shu kanalga obuna bo'ladi; xona yopilsa — obuna ham yopiladi.
  useEffect(() => {
    setOpenChannelId(channelId);
    return () => setOpenChannelId(null);
  }, [channelId]);

  // Chiqib ketganda yuborilmay qolgan nusxalarning `blob:` manzillari bo'shatiladi.
  useEffect(
    () => () => {
      outboxRef.current.forEach(revokePreview);
    },
    [],
  );

  /**
   * O'qildi: lentadagi oxirgi xabargacha — faqat ko'rinib turganda, faqat
   * oldinga. Yiqilgan so'rovni kursor o'zi qayta yuboradi (`read-marker.ts`).
   */
  const markRead = useCallback(() => {
    if (lastId === null || !isViewingChannel(channelId)) return;
    if (readMarker.mark(lastId)) clearChannelUnread(queryClient, channelId);
  }, [channelId, lastId, queryClient, readMarker]);

  useEffect(() => {
    markRead();
    const onVisible = () => {
      if (document.visibilityState === "visible") markRead();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [markRead]);

  const patchOutbox = useCallback((id: number, patch: (message: StaffMessage) => StaffMessage | null) => {
    setOutbox((current) =>
      current.flatMap((message) => {
        if (message.id !== id) return [message];
        const next = patch(message);
        return next ? [next] : [];
      }),
    );
  }, []);

  /**
   * Fayllar navbati: bir nechta fayl (Telegram'dagidek to'plam) lentaga birdan
   * tushadi, lekin serverga KETMA-KET yuklanadi — server tartibi ham shunday,
   * katta video boshqalarini bo'g'maydi. `deliver` xatoni o'zi ushlaydi —
   * zanjir uzilmaydi.
   */
  const fileQueue = useRef<Promise<void>>(Promise.resolve());

  /** Navbatdagi nusxani serverga yuboradi; o'sha `client_id` — takror yuborishda yangi xabar yo'q. */
  const deliver = useCallback(
    async (pending: StaffMessage) => {
      const box = pending.outbox;
      if (!box) return;
      try {
        const saved = box.file
          ? await sendStaffFile({
              channelId,
              file: box.file,
              fileName: box.fileName ?? "fayl",
              clientId: box.clientId,
              text: pending.text,
              duration: box.duration,
              replyToId: box.replyToId,
              orderId: box.orderId,
            })
          : await sendStaffMessage({
              channelId,
              text: pending.text,
              clientId: box.clientId,
              replyToId: box.replyToId,
              orderId: box.orderId,
            });
        // Kanal id si javobda bo'lmasa — biznikidan.
        const message = saved.channelId > 0 ? saved : { ...saved, channelId };
        if (!updateMessages(queryClient, channelId, (data) => upsertServerMessage(data, message))) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.staffChatMessages(channelId) });
        }
        revokePreview(pending);
        patchOutbox(pending.id, () => null);
        refreshChatCounts(queryClient);
      } catch (error) {
        const text = staffChatErrorMessage(error, box.file ? "Fayl yuborishda xatolik" : "Xabar yuborilmadi");
        // Hajm xatosi qayta urinish bilan hal bo'lmaydi — darhol aytiladi.
        if (isFileTooLargeError(error)) toast.error(text);
        patchOutbox(pending.id, (message) => ({
          ...message,
          pending: false,
          failed: true,
          outbox: message.outbox ? { ...message.outbox, error: text } : message.outbox,
        }));
      }
    },
    [channelId, patchOutbox, queryClient],
  );

  const enqueue = useCallback(
    (input: {
      text: string;
      file?: File | null;
      /** Ovozli xabar davomiyligi, soniya. */
      duration?: number | null;
      replyTo?: StaffMessage | null;
      order?: StaffOrderRef | null;
    }) => {
      const file = input.file ?? null;
      if (file) {
        const problem = staffFileProblem(file);
        if (problem) {
          toast.error(problem);
          return false;
        }
      }
      const pending = createPendingStaffMessage({
        channelId,
        text: input.text,
        file,
        duration: input.duration ?? null,
        replyTo: input.replyTo ?? null,
        order: input.order ?? null,
      });
      setOutbox((current) => [...current, pending]);
      if (file) {
        fileQueue.current = fileQueue.current.then(() => deliver(pending));
        return true;
      }
      void deliver(pending);
      return true;
    },
    [channelId, deliver],
  );

  const retry = useCallback(
    (message: StaffMessage) => {
      const next: StaffMessage = {
        ...message,
        pending: true,
        failed: false,
        outbox: message.outbox ? { ...message.outbox, error: null } : message.outbox,
      };
      patchOutbox(message.id, () => next);
      void deliver(next);
    },
    [deliver, patchOutbox],
  );

  const discard = useCallback(
    (message: StaffMessage) => {
      revokePreview(message);
      patchOutbox(message.id, () => null);
    },
    [patchOutbox],
  );

  const edit = useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) => editStaffMessage(id, text),
    onSuccess: (saved, { id }) => {
      updateMessages(queryClient, channelId, (data) =>
        patchMessage(data, id, (current) => ({ ...saved, channelId, isRead: current.isRead || saved.isRead })),
      );
      // Ro'yxatdagi «oxirgi xabar» ham yangi matnda (§16d) — soket va qayta so'rovni kutmaydi.
      syncChannelPreview(queryClient, channelId, { ...saved, id });
      refreshChatCounts(queryClient);
    },
    onError: (error) => toast.error(staffChatErrorMessage(error, "Xabarni tahrirlashda xatolik")),
  });

  const remove = useMutation({
    mutationFn: (message: StaffMessage) => deleteStaffMessage(message.id),
    onSuccess: (_, message) => {
      updateMessages(queryClient, channelId, (data) => markDeletedIn(data, message.id));
      syncChannelPreview(queryClient, channelId, { ...message, text: "", isDeleted: true });
      refreshChatCounts(queryClient);
    },
    onError: (error) => toast.error(staffChatErrorMessage(error, "Xabarni o'chirishda xatolik")),
  });

  return { messages, timeline, enqueue, retry, discard, edit, remove };
}
