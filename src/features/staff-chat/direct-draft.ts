import { ApiError } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";

import { staffPeerOf } from "./chief-chat";
import type { ChatPeer, ChiefPeerRow } from "./chief-chat";
import { LOGIST_CHIEF_PAIR, mapStaffChannel, parsePeerKind } from "./types";
import type { StaffChannel, StaffMessage, StaffPeerKind } from "./types";

/**
 * Lichka hali yo'q suhbatdoshga yozish (hujjat 205 A1.3).
 *
 * Chat ochilganda kanal YARATILMAYDI: «qoralama» xona ochiladi, birinchi
 * xabar `POST channels/direct/messages/` bilan ketadi va kanal shu xabar
 * bilan birga paydo bo'ladi (xabar o'tmasa kanal ham yo'q). Eski serverda
 * (yo'l yo'q — 404 kodsiz yoki 405) avvalgi tartib: `channels/direct/`, keyin
 * oddiy xabar. Bu yerda sof qoidalar; tarmoq — `api.ts`, holat — `use-direct-draft.ts`.
 * Logist saytidagi `direct-draft.ts` bilan bir xil.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Kimga yozilmoqda
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Suhbatdosh: foydalanuvchi id si (`peers/[].peer_id`) yoki o'rin id si
 * (logistdan bosh kuryerga, 185 §3.1 `seat_id`). Bosh kuryer logistga
 * faqat foydalanuvchi id si bilan yozadi.
 */
export type DirectTarget = { by: "peer"; kind: StaffPeerKind; id: number } | { by: "seat"; seatId: number };

/** Manzil qatoridagi `?to=` qiymati: `staff:12` yoki `seat:7`. */
export function directTargetParam(target: DirectTarget): string {
  return target.by === "seat" ? `seat:${target.seatId}` : `${target.kind}:${target.id}`;
}

export function parseDirectTarget(value: string | null | undefined): DirectTarget | null {
  const match = /^(chief|staff|courier|seat):(\d+)$/.exec(value?.trim() ?? "");
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return match[1] === "seat" ? { by: "seat", seatId: id } : { by: "peer", kind: parsePeerKind(match[1]), id };
}

/**
 * Qoralama xona faqat shu saytning juftligi uchun: logist — bosh kuryerga
 * (`chief:` yoki `seat:`), bosh kuryer — logistga (`staff:`). Boshqa tur
 * (`courier:` …) qo'lda yozilgan havola — xona «Bosh kuryer»/«Logist» deb
 * ochilib, boshqa odamga lichka yaratib yubormasin.
 */
export function isDraftTargetFor(target: DirectTarget, peerKind: StaffPeerKind): boolean {
  return target.by === "seat" ? peerKind === "chief" : target.kind === peerKind;
}

/** Suhbatdosh qatoridan — har doim foydalanuvchi id si bilan. */
export function peerTarget(peer: Pick<ChatPeer, "kind" | "peerId">): DirectTarget {
  return { by: "peer", kind: peer.kind, id: peer.peerId };
}

/** `channels/direct/` tanasi: `{peer_kind, peer_id}` yoki `{peer_kind: "chief", seat_id}`. */
export function directTargetBody(target: DirectTarget): Record<string, string | number> {
  return target.by === "seat"
    ? { peer_kind: "chief", seat_id: target.seatId }
    : { peer_kind: target.kind, peer_id: target.id };
}

export function matchesTarget(peer: Pick<ChatPeer, "kind" | "peerId" | "seatId">, target: DirectTarget): boolean {
  return target.by === "seat" ? peer.seatId === target.seatId : peer.kind === target.kind && peer.peerId === target.id;
}

/** `peers/` qatorlaridan maqsad; ro'yxat yuklanmagan yoki topilmadi — `null`. */
export function findTargetRow(rows: readonly ChiefPeerRow[], target: DirectTarget): ChiefPeerRow | null {
  return rows.find((row) => matchesTarget(row.peer, target)) ?? null;
}

/** Qoralama xonasining vaqtinchalik (MANFIY) kanal id si — har suhbatdosh uchun barqaror. */
export function draftChannelId(target: DirectTarget): number {
  return target.by === "seat" ? -(1_000_000 + target.seatId) : -target.id;
}

/**
 * Qoralama xonasi uchun vaqtinchalik kanal (sarlavha va yozish maydoni):
 * id MANFIY — server id lari bilan to'qnashmaydi va soketga obuna bo'lmaydi.
 */
export function draftChannel(target: DirectTarget, peer: ChatPeer | null): StaffChannel {
  const id = draftChannelId(target);
  return {
    ...mapStaffChannel({ id, kind: "direct", direct_pair: LOGIST_CHIEF_PAIR, title: peer?.fullName ?? "" }),
    peer: peer ? staffPeerOf(peer) : null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Birinchi xabar
// ─────────────────────────────────────────────────────────────────────────────

/** Xabar maydonlari — `channels/{id}/messages/` dagidek. */
export type FirstMessageInput = {
  text: string;
  file: File | Blob | null;
  fileName: string | null;
  /** Ovoz va video — soniya. */
  duration: number | null;
  orderId: string | null;
  /** Idempotent kalit: qayta yuborishda o'sha — server takror xabar yaratmaydi. */
  clientId: string;
};

export type FirstMessageResult = { channel: StaffChannel; message: StaffMessage };

/** `direct` — yangi yo'l bilan; `fallback` — eski server, kanal avval ochildi. */
export type FirstMessageOutcome = FirstMessageResult & { via: "direct" | "fallback" };

/** Yo'l serverda yo'q: kodsiz 404 yoki 405. Biznes xatolari (`404 peer_not_found` …) — yo'q emas. */
export function isRouteMissing(error: unknown): boolean {
  return isEndpointMissing(error) || (error instanceof ApiError && error.status === 405);
}

export type FirstMessageDeps = {
  /** Yangi yo'l bu sessiyada allaqachon «yo'q» chiqqan — so'ralmaydi. */
  routeMissing: () => boolean;
  markRouteMissing: () => void;
  postFirst: (target: DirectTarget, input: FirstMessageInput) => Promise<FirstMessageResult>;
  openDirect: (target: DirectTarget) => Promise<StaffChannel>;
  sendToChannel: (channelId: number, input: FirstMessageInput) => Promise<StaffMessage>;
};

/**
 * Birinchi xabar: avval `channels/direct/messages/`; yo'l yo'q bo'lsa —
 * avvalgi tartib (lichka ochiladi, keyin xabar). Boshqa xato — o'zicha
 * qaytadi (kanal yaratilmagan, xabar qayta yuborilishi mumkin).
 */
export async function deliverFirstMessage(
  target: DirectTarget,
  input: FirstMessageInput,
  deps: FirstMessageDeps,
): Promise<FirstMessageOutcome> {
  if (!deps.routeMissing()) {
    try {
      return { ...(await deps.postFirst(target, input)), via: "direct" };
    } catch (error) {
      if (!isRouteMissing(error)) throw error;
      deps.markRouteMissing();
    }
  }
  const channel = await deps.openDirect(target);
  const message = await deps.sendToChannel(channel.id, input);
  return { channel, message, via: "fallback" };
}

/**
 * Kanal ochildi — suhbatdoshlar keshidagi qator darhol «yozishma» bo'ladi
 * (`has_messages: true`): ro'yxat `peers/` qayta kelguncha kutmaydi.
 */
export function withPeerConversation(
  peers: readonly ChatPeer[],
  target: DirectTarget,
  channelId: number,
  message: Pick<StaffMessage, "text" | "kind" | "createdAt"> & { id?: number },
): ChatPeer[] {
  return peers.map((peer) => {
    if (!matchesTarget(peer, target)) return peer;
    const current = peer.channel?.id === channelId ? peer.channel : null;
    return {
      ...peer,
      channel: {
        id: channelId,
        unread: current?.unread ?? 0,
        pinned: current?.pinned ?? false,
        muted: current?.muted ?? false,
        canWrite: current?.canWrite ?? true,
        hasMessages: true,
        lastMessage: {
          id: message.id !== undefined && message.id > 0 ? message.id : null,
          text: message.text,
          kind: message.kind,
          createdAt: message.createdAt || null,
          isMine: true,
          isRead: false,
          deleted: false,
        },
      },
    };
  });
}
