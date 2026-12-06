"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { readAcademyPublished } from "@/features/academy/types";
import { ENDPOINTS, wsUrl } from "@/lib/api-constants";
import { DEMO_MODE } from "@/lib/demo/mode";
import { emitOperatorSocketEvent, emitOperatorSocketReconnect } from "@/lib/operator-socket-bus";
import { academyKeys, queryKeys } from "@/lib/query-keys";
import { openReconnectingSocket } from "@/lib/reconnecting-socket";
import { sessionStorage } from "@/lib/session-storage";

import { getOpenChannelId, onOpenChannelChange, setChatCommandSender } from "./live";
import { applyChatEvent } from "./realtime";

/** Proksi va server bo'sh ulanishni uzmasin (185 §3.4: `ping` → `pong`). */
const PING_MS = 30_000;

/**
 * Logistlar chati soketi — `/ws/operator/?token=` (185 §3.4, variant a).
 * Sklad soketi (`/ws/sklad/`) alohida qoladi. Faqat chat bor serverda ulanadi
 * (`enabled` — menyudagi son yuklangan): eski server bosh kuryerni rad etadi,
 * bekorga qayta ulanib yotmasin. Ochiq lichkaga `subscribe`; uzilishdan keyin
 * chat keshi to'liq yangilanadi (uzilish paytidagi hodisalar qaytmaydi).
 * Shu soketdan «Qo'llanma» hodisasi ham keladi (`academy_lessons_published`,
 * javob 194 §8) — darslar ro'yxati va menyudagi son qayta so'raladi.
 * Boshqa bo'limlar (kuryer almashish, 203 §7.3) hodisani `operator-socket-bus`
 * orqali oladi — bitta ulanish.
 */
export function useChatLive(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (DEMO_MODE || !enabled) return;
    const username = sessionStorage.read()?.username ?? null;

    const socket = openReconnectingSocket({
      url: () => {
        const token = sessionStorage.accessToken;
        return token ? `${wsUrl(ENDPOINTS.operatorSocket)}?token=${encodeURIComponent(token)}` : null;
      },
      onEvent: (event) => {
        emitOperatorSocketEvent(event);
        if (readAcademyPublished(event)) {
          void queryClient.invalidateQueries({ queryKey: academyKeys.all });
          return;
        }
        applyChatEvent(queryClient, event, { username });
      },
      onOpen: ({ reconnected }) => {
        const channelId = getOpenChannelId();
        if (channelId !== null) socket.send({ action: "subscribe", channel_id: channelId });
        if (!reconnected) return;
        void queryClient.invalidateQueries({ queryKey: queryKeys.staffChat });
        emitOperatorSocketReconnect();
      },
    });

    setChatCommandSender((data) => socket.send(data));
    const stopListening = onOpenChannelChange((channelId, previous) => {
      if (previous !== null) socket.send({ action: "unsubscribe", channel_id: previous });
      if (channelId !== null) socket.send({ action: "subscribe", channel_id: channelId });
    });
    const ping = setInterval(() => socket.send({ action: "ping" }), PING_MS);

    return () => {
      clearInterval(ping);
      stopListening();
      setChatCommandSender(null);
      socket.close();
    };
  }, [enabled, queryClient]);
}
