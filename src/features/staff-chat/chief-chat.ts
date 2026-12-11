import { staffAvatarUrl } from "@/lib/avatar";
import { formatRelative, parseDate } from "@/lib/format";
import {
  asArray,
  asBool,
  asInt,
  asOptionalInt,
  asOptionalNumber,
  asOptionalString,
  asRecord,
  asString,
  isRecord,
} from "@/lib/parse";

import { isChiefPairChannel, isDeletedPreview, mapFilialRef, parsePeerKind } from "./types";
import type { StaffChannel, StaffFilialRef, StaffPeer, StaffPeerKind } from "./types";

/**
 * Logist ↔ bosh kuryer chati (hujjat 179, backend javobi 185).
 *
 * Yangi chat tizimi emas: mavjud `staff-chat` ning `direct` kanali, faqat
 * yangi juftlik (`direct_pair: "logist_chief"`). Bu yerda sof qoidalar:
 * suhbatdoshlar ro'yxati (`peers/`), ro'yxat qatorlari va xabardagi zakaz
 * raqami / telefon bo'yicha qidiruv (`lookup/`).
 */

// ─────────────────────────────────────────────────────────────────────────────
// Suhbatdoshlar — `GET peers/` (185 §3.3)
// ─────────────────────────────────────────────────────────────────────────────

/** Suhbatdosh bilan lichkaning qisqa holati; lichka hali yo'q — `null`. */
export type ChatPeerChannel = {
  id: number;
  unread: number;
  pinned: boolean;
  muted: boolean;
  canWrite: boolean;
  /**
   * Lichkada kamida bitta xabar bor (205 A1.1) — ro'yxatga kirish belgisi.
   * `last_message: null` bo'lsa ham `true` bo'lishi mumkin (hammasi o'chirilgan).
   * Eski server kalitni bermaydi — `null` (avvalgi qoida: oxirgi xabar bo'yicha).
   */
  hasMessages: boolean | null;
  lastMessage: PeerLastMessage | null;
};

/** Lichka qatoridagi oxirgi xabar (`peers/[].channel.last_message`). */
export type PeerLastMessage = {
  /** Server bersa; tahrir/o'chirishda qator shu bilan topiladi (§16d). */
  id: number | null;
  text: string;
  kind: string;
  createdAt: string | null;
  isMine: boolean;
  isRead: boolean;
  /** O'chirilgan — ro'yxatda «Xabar o'chirildi». */
  deleted: boolean;
};

/**
 * Onlayn holat (205 A4): `is_online` va `last_seen_at`. Server bermasa yoki
 * keshi ishlamasa ikkalasi `null` — holat `null`, ekranda hech narsa chizilmaydi.
 */
export type PeerPresence = { online: boolean; lastSeenAt: string | null };

export type ChatPeer = {
  /** Logistga `chief`, bosh kuryerga `staff` (logist). */
  kind: StaffPeerKind;
  /** Foydalanuvchi id si — `channels/direct/ {peer_kind, peer_id}`. */
  peerId: number;
  /** O'rin id si (zakazdagi `chief_courier.id`); bermasa `null`. */
  seatId: number | null;
  fullName: string;
  avatarUrl: string | null;
  /** «Bosh kuryer» · «Logist». */
  roleLabel: string;
  filial: StaffFilialRef | null;
  /** Viloyat kodlari (bosh kuryerda); logistda bo'sh. */
  regions: string[];
  /** Rol «hamma viloyat» qamrovida. */
  allRegions: boolean;
  /** 205 A4; noma'lum — `null`. */
  presence: PeerPresence | null;
  channel: ChatPeerChannel | null;
};

/** `is_online: bool` bo'lsa — holat bor; ikkalasi `null`/yo'q — noma'lum. */
export function mapPeerPresence(raw: unknown): PeerPresence | null {
  if (!isRecord(raw)) return null;
  const lastSeenAt = asOptionalString(raw.last_seen_at);
  const online = raw.is_online;
  if (typeof online === "boolean") return { online, lastSeenAt };
  return lastSeenAt ? { online: false, lastSeenAt } : null;
}

function asKnownBool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function mapPeerChannel(raw: unknown): ChatPeerChannel | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  const last = raw.last_message;
  return {
    id,
    unread: Math.max(0, asInt(raw.unread)),
    pinned: asBool(raw.pinned),
    muted: asBool(raw.muted),
    canWrite: asBool(raw.can_write, true),
    hasMessages: asKnownBool(raw.has_messages),
    lastMessage: isRecord(last)
      ? {
          id: asOptionalInt(last.id),
          text: asString(last.text),
          kind: asString(last.kind) || "text",
          createdAt: asOptionalString(last.created_at ?? last.at),
          isMine: asBool(last.is_mine),
          isRead: asBool(last.is_read),
          deleted: isDeletedPreview(last),
        }
      : null,
  };
}

export function mapChatPeer(raw: unknown): ChatPeer | null {
  if (!isRecord(raw)) return null;
  const peerId = asOptionalInt(raw.peer_id ?? raw.id);
  if (peerId === null) return null;
  const kind = parsePeerKind(raw.peer_kind ?? raw.kind);
  return {
    kind,
    peerId,
    seatId: asOptionalInt(raw.seat_id),
    fullName: asString(raw.full_name ?? raw.name),
    avatarUrl: staffAvatarUrl(raw),
    roleLabel: asOptionalString(raw.role_label)?.trim() || (kind === "chief" ? "Bosh kuryer" : "Logist"),
    filial: mapFilialRef(raw.filial),
    regions: asArray(raw.regions).map((item) => asString(item)).filter(Boolean),
    allRegions: asBool(raw.all_regions),
    presence: mapPeerPresence(raw),
    channel: mapPeerChannel(raw.channel),
  };
}

/** `{peers: [...]}` yoki yalang'och massiv; takroriy suhbatdosh bitta qoladi. Tartib — serverniki. */
export function mapChatPeers(raw: unknown): ChatPeer[] {
  const items = Array.isArray(raw) ? raw : asArray(asRecord(raw).peers ?? asRecord(raw).results);
  const seen = new Set<string>();
  const peers: ChatPeer[] = [];
  for (const item of items) {
    const peer = mapChatPeer(item);
    if (!peer) continue;
    const key = `${peer.kind}:${peer.peerId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    peers.push(peer);
  }
  return peers;
}

/** Suhbatdosh → kanal sarlavhasidagi `peer` (lichka javobida bo'lmasa). */
export function staffPeerOf(peer: ChatPeer): StaffPeer {
  return {
    id: peer.peerId,
    kind: peer.kind,
    fullName: peer.fullName,
    avatarUrl: peer.avatarUrl,
    roleLabel: peer.roleLabel,
    filial: peer.filial,
    isActive: true,
  };
}

/**
 * Qatorning ikkinchi satri: filial va viloyatlar. «Hamma viloyat» — shunday
 * yoziladi; viloyat kodlari o'zgartirilmaydi (ular serverning o'z nomi).
 */
export function peerScopeText(peer: Pick<ChatPeer, "filial" | "regions" | "allRegions">): string {
  const parts: string[] = [];
  if (peer.filial?.name) parts.push(peer.filial.name);
  if (peer.allRegions) parts.push("Hamma viloyat");
  else if (peer.regions.length > 0) parts.push(peer.regions.join(", "));
  return parts.join(" · ");
}

// ─────────────────────────────────────────────────────────────────────────────
// Ro'yxat qatorlari
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Bitta suhbatdosh qatori: `peers/` (tartib va yozishmasizlar) + keshdagi
 * jonli lichka (`?kind=team,direct` — real vaqt uni darhol yangilaydi).
 * Lichka keshda bo'lsa son va oxirgi xabar o'shandan, aks holda `peers/` dan.
 */
export type ChiefPeerRow = {
  key: string;
  peer: ChatPeer;
  /** Keshdagi lichka; hali yo'q yoki ro'yxat yuklanmagan — `null`. */
  channel: StaffChannel | null;
  /** Ochish uchun kanal id si (kesh yoki `peers/`); lichka yo'q — `null`. */
  channelId: number | null;
  unread: number;
  muted: boolean;
  pinned: boolean;
  previewText: string;
  previewAt: string | null;
};

function directFor(peer: ChatPeer, directs: readonly StaffChannel[]): StaffChannel | null {
  const byId = peer.channel ? directs.find((channel) => channel.id === peer.channel?.id) : undefined;
  if (byId) return byId;
  return (
    directs.find(
      (channel) =>
        channel.kind.toLowerCase() === "direct" &&
        channel.peer?.id === peer.peerId &&
        channel.peer.kind === peer.kind,
    ) ?? null
  );
}

/**
 * Qatorlar filial guruhlari tartibida (192 §2.3, `groupPeerRows`): ro'yxat ham,
 * «Logistga yozish» ham shu funksiyadan — ikkalasida bir filial logistlari yonma-yon.
 */
export function chiefPeerRows(
  peers: readonly ChatPeer[],
  directs: readonly StaffChannel[],
  ownFilialId: number | null = null,
): ChiefPeerRow[] {
  return groupPeerRows(peers.map((peer) => peerRow(peer, directs)), ownFilialId).flatMap((group) => group.rows);
}

function peerRow(peer: ChatPeer, directs: readonly StaffChannel[]): ChiefPeerRow {
  const channel = directFor(peer, directs);
  const last = peer.channel?.lastMessage ?? null;
  return {
    key: `${peer.kind}:${peer.peerId}`,
    peer,
    channel,
    channelId: channel?.id ?? peer.channel?.id ?? null,
    unread: channel ? channel.unread : (peer.channel?.unread ?? 0),
    muted: channel ? channel.state.muted : (peer.channel?.muted ?? false),
    pinned: channel ? channel.state.pinned : (peer.channel?.pinned ?? false),
    // O'chirilgan oxirgi xabar matnsiz — qatorda «Xabar o'chirildi» (§16d).
    previewText: channel?.lastMessage ? channel.lastMessage.text : last?.deleted ? "" : (last?.text ?? ""),
    previewAt: channel?.lastMessage?.at ?? last?.createdAt ?? null,
  };
}

/** Bir filial logistlari (192 §2.3). */
export type PeerRowGroup = {
  key: string;
  /** Qatorda filial kelmagan — `null` (oxirgi guruh). */
  filial: StaffFilialRef | null;
  /** O'z hubimiz — ro'yxat boshida. */
  own: boolean;
  rows: ChiefPeerRow[];
};

/**
 * `peers/` endi hamma filialning logistlarini beradi (192 §2.3), har qatorda
 * `filial`. Guruhlar: o'z hubimiz birinchi, qolganlari server tartibida
 * birinchi uchragan joyida, filialsizlar oxirida; guruh ichida — server
 * tartibi (qadalgan → oxirgi xabar → ism). Eski server faqat o'z hubini
 * beradi — bitta guruh, tartib o'zgarmaydi.
 */
export function groupPeerRows(rows: readonly ChiefPeerRow[], ownFilialId: number | null = null): PeerRowGroup[] {
  const groups = new Map<string, PeerRowGroup>();
  for (const row of rows) {
    const filial = row.peer.filial;
    const key = filial ? `filial:${filial.id}` : "filial:none";
    const group = groups.get(key) ?? { key, filial, own: filial !== null && filial.id === ownFilialId, rows: [] };
    groups.set(key, { ...group, rows: [...group.rows, row] });
  }
  const rank = (group: PeerRowGroup) => (group.own ? 0 : group.filial ? 1 : 2);
  return [...groups.values()].sort((left, right) => rank(left) - rank(right));
}

/** «Shaxsiy» bo'limiga faqat bosh kuryer bo'lmagan lichkalar (ular o'z bo'limida). */
export function withoutChiefDirects(channels: readonly StaffChannel[]): StaffChannel[] {
  return channels.filter((channel) => !isChiefPairChannel(channel));
}

// ─────────────────────────────────────────────────────────────────────────────
// Yozishmalar va «Yangi chat» (egasi, 2026-12-06)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Suhbatdosh bilan yozishma bor — chat ro'yxatda turadi. Asosiy belgi —
 * `peers/` dagi `has_messages` (205 A1.1): hamma xabar o'chirilsa ham
 * (`last_message: null`) chat ro'yxatda qoladi. O'qilmagan son yoki keshdagi
 * lichkaning oxirgi xabari — ham yozishma. Eski server kalitni bermasa —
 * avvalgi qoida (oxirgi xabar bo'yicha).
 */
export function hasConversation(row: ChiefPeerRow): boolean {
  if (row.unread > 0 || row.channel?.lastMessage != null) return true;
  const known = row.peer.channel?.hasMessages ?? null;
  if (known !== null) return known;
  return row.peer.channel?.lastMessage != null;
}

/**
 * Ro'yxatda faqat yozishmasi bor suhbatdoshlar — Telegram chatlari kabi, hamma
 * logist oldindan ochiq turmaydi. Yangi suhbat «Yangi chat» dan boshlanadi;
 * hozir ochiq (hali bo'sh) lichka birinchi xabargacha ro'yxatda qoladi.
 */
export function conversationRows(rows: readonly ChiefPeerRow[], activeChannelId: number | null): ChiefPeerRow[] {
  return rows.filter(
    (row) => hasConversation(row) || (activeChannelId !== null && row.channelId === activeChannelId),
  );
}

/**
 * Qidiruvda yozishmasi yo'q mos suhbatdoshlar — «Yangi chat boshlash»
 * bo'limi: ismni yozib, darhol yangi chat ochish mumkin. Bo'sh qidiruvda — hech kim.
 */
export function newChatMatches(
  rows: readonly ChiefPeerRow[],
  conversations: readonly ChiefPeerRow[],
  search: string,
): ChiefPeerRow[] {
  if (!search.trim()) return [];
  const listed = new Set(conversations.map((row) => row.key));
  return filterPeerRows(
    rows.filter((row) => !listed.has(row.key)),
    search,
  );
}

/** Ism bo'yicha suzish (lotin/kirill farqisiz qidiruv serverda; bu — tezkor lokal suzgich). */
export function filterPeerRows(rows: readonly ChiefPeerRow[], search: string): ChiefPeerRow[] {
  const needle = search.trim().toLowerCase();
  if (!needle) return [...rows];
  return rows.filter(
    (row) =>
      row.peer.fullName.toLowerCase().includes(needle) ||
      (row.peer.filial?.name ?? "").toLowerCase().includes(needle),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Onlayn holat — `peers/` va `staff_presence` hodisasi (205 A4)
// ─────────────────────────────────────────────────────────────────────────────

/** Ekrandagi holat: «Onlayn» yoki «Faol edi: 5 daqiqa oldin»; noma'lum — `null`. */
export type PresenceLabel = { online: boolean; text: string };

export function presenceLabel(presence: PeerPresence | null): PresenceLabel | null {
  if (!presence) return null;
  if (presence.online) return { online: true, text: "Onlayn" };
  const seen = parseDate(presence.lastSeenAt);
  return seen ? { online: false, text: `Faol edi: ${formatRelative(seen)}` } : null;
}

/**
 * `{"type": "staff_presence", "peer_kind", "peer_id", "is_online", "last_seen_at"}`.
 * `peer_id` — foydalanuvchi id si (`peers/[].peer_id` bilan bir fazoda).
 */
export type PresenceEvent = { peerKind: StaffPeerKind; peerId: number; online: boolean; lastSeenAt: string | null };

export function readPresenceEvent(raw: unknown): PresenceEvent | null {
  const json = asRecord(raw);
  const peerId = asOptionalInt(json.peer_id);
  if (peerId === null || typeof json.is_online !== "boolean") return null;
  return {
    peerKind: parsePeerKind(json.peer_kind),
    peerId,
    online: json.is_online,
    lastSeenAt: asOptionalString(json.last_seen_at),
  };
}

/**
 * Hodisani suhbatdoshlar keshiga qo'llaydi. Mos kelmasa — o'sha massiv
 * (kesh qayta chizilmaydi). Uzilishda server vaqt bermasa — avvalgisi qoladi.
 */
export function applyPresenceEvent(peers: ChatPeer[], event: PresenceEvent): ChatPeer[] {
  let changed = false;
  const next = peers.map((peer) => {
    if (peer.kind !== event.peerKind || peer.peerId !== event.peerId) return peer;
    const lastSeenAt = event.lastSeenAt ?? peer.presence?.lastSeenAt ?? null;
    if (peer.presence?.online === event.online && peer.presence.lastSeenAt === lastSeenAt) return peer;
    changed = true;
    return { ...peer, presence: { online: event.online, lastSeenAt } };
  });
  return changed ? next : peers;
}

// ─────────────────────────────────────────────────────────────────────────────
// Xabardagi zakaz raqami va telefon — `GET lookup/` (185 §3.9)
// ─────────────────────────────────────────────────────────────────────────────

export type ChatLookupQuery = { type: "order_number" | "phone"; value: string };

export type ChatLookupOrder = {
  id: string;
  orderNumber: string;
  status: string;
  clientName: string;
  phone: string;
  districtName: string | null;
  createdAt: string | null;
  payableAmount: number | null;
  courierName: string | null;
  filialName: string | null;
};

export type ChatLookupResult = {
  /** Ko'rinadigan moslar soni (20 dan ko'p bo'lishi mumkin). */
  count: number;
  /** Mos keldi, lekin chaqiruvchiga ko'rinmaydi. */
  hiddenCount: number;
  /** Ko'rinadiganlar, eng yangisi yuqorida, ko'pi bilan 20. */
  orders: ChatLookupOrder[];
};

function mapLookupOrder(raw: unknown): ChatLookupOrder | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  if (!id) return null;
  const courier = asRecord(raw.courier);
  const filial = asRecord(raw.sales_filial);
  return {
    id,
    orderNumber: asString(raw.order_number),
    status: asString(raw.status),
    clientName: asString(raw.client_name),
    phone: asString(raw.phone),
    districtName: asOptionalString(raw.district_name),
    createdAt: asOptionalString(raw.created_at),
    payableAmount: asOptionalNumber(raw.payable_amount),
    courierName: asOptionalString(courier.full_name),
    filialName: asOptionalString(filial.name),
  };
}

export function mapChatLookup(raw: unknown): ChatLookupResult {
  const json = asRecord(raw);
  const orders = asArray(json.orders).flatMap((item) => mapLookupOrder(item) ?? []);
  return {
    count: Math.max(orders.length, asInt(json.count)),
    hiddenCount: Math.max(0, asInt(json.hidden_count)),
    orders,
  };
}

/**
 * Zakaz raqami so'rovi: boshidagi `#` olib tashlanadi (server ham shunday
 * qiladi). Bo'sh qolsa — `null`.
 */
export function orderLookupQuery(orderNumber: string): ChatLookupQuery | null {
  const value = orderNumber.trim().replace(/^#/, "");
  return value ? { type: "order_number", value } : null;
}

/** Telefon so'rovi: faqat raqamlar, kamida 9 ta (server oxirgi 9 tasi bo'yicha qidiradi). */
export function phoneLookupQuery(phone: string): ChatLookupQuery | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 9 ? { type: "phone", value: digits } : null;
}

/**
 * Bosishdan keyin nima bo'ladi: bitta zakaz — darhol ochiladi; bir nechta —
 * ro'yxat; topildi-yu ko'rinmaydi — «sizda ko'rinmaydi»; hech narsa — «topilmadi».
 */
export type LookupOutcome =
  | { kind: "open"; order: ChatLookupOrder }
  | { kind: "list"; orders: ChatLookupOrder[]; more: number }
  | { kind: "hidden"; hiddenCount: number }
  | { kind: "none" };

export function lookupOutcome(result: ChatLookupResult): LookupOutcome {
  if (result.orders.length === 1 && result.count <= 1) return { kind: "open", order: result.orders[0] };
  if (result.orders.length > 0) {
    return { kind: "list", orders: result.orders, more: Math.max(0, result.count - result.orders.length) };
  }
  if (result.hiddenCount > 0) return { kind: "hidden", hiddenCount: result.hiddenCount };
  return { kind: "none" };
}
