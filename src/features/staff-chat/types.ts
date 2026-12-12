import { resolveMediaUrl } from "@/lib/api-constants";
import { staffAvatarUrl } from "@/lib/avatar";
import { parseDate } from "@/lib/format";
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

import { mapReactions } from "./reactions";
import type { MessageReaction } from "./reactions";

/**
 * Logistlar bilan chat (hujjat 179, backend javobi 185) — model va `fromJson`.
 *
 * Logist saytidagi `features/staff-chat/types.ts` ning bosh kuryerga keragi:
 * `direct` kanal (juftlik «logist ↔ bosh kuryer») va `team` — kuryerlar guruhi
 * (hujjat 228). Xodimlar guruhi, zakaz, lid muhokamalari bosh kuryerga yopiq
 * (185 §3.2) — ularning maydonlari yo'q.
 * Kalit nomlari va qoidalar logistdagidek: ikki sayt bir xil ishlasin.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Kanal
// ─────────────────────────────────────────────────────────────────────────────

/** Suhbatdosh turi (185 §3.1): bosh kuryerga logist — `staff`. */
export type StaffPeerKind = "courier" | "staff" | "chief";

export type StaffFilialRef = { id: number; name: string };

export type StaffPeer = {
  id: number;
  kind: StaffPeerKind;
  fullName: string;
  avatarUrl: string | null;
  /** «Logist» · «Bosh kuryer» (185 §3.1). */
  roleLabel?: string | null;
  filial?: StaffFilialRef | null;
  /** Faolsizlangan suhbatdosh — yozish yopiq (`peer_inactive`). */
  isActive?: boolean;
};

/** Juftlik belgisi (`direct_pair`) — shaxsiy yozishma; tahrir muddatini server hal qiladi (235 §4). */
export const LOGIST_CHIEF_PAIR = "logist_chief";

/** Juftlikda matn chegarasi (185 §3.7) — `400 text_too_long`. */
export const STAFF_TEXT_LIMIT = 4096;

/** Lichkaning shaxsiy holati (`me`, 185 §3.10). */
export type StaffChannelState = {
  pinned: boolean;
  muted: boolean;
  hidden: boolean;
  markedUnread: boolean;
};

/** Ro'yxatdagi «oxirgi xabar» (kuryerlar guruhi qatori). */
export type StaffChannelPreview = {
  /** Xabar id'si — server bersa; tahrir/o'chirishda qator shu bilan topiladi (§16d). */
  id?: number | null;
  text: string;
  at: string | null;
  by?: string | null;
  /** Oxirgi xabar o'chirilgan — ro'yxatda «Xabar o'chirildi». */
  deleted?: boolean;
};

export type StaffChannel = {
  id: number;
  kind: string;
  title: string;
  peer: StaffPeer | null;
  unread: number;
  /** `by` — kim yozgani (guruh qatorida ko'rinadi); server bermasa yo'q. */
  lastMessage: StaffChannelPreview | null;
  state: StaffChannelState;
  /** Yozish ochiqmi (185 §3.1); eski server — `true`. */
  canWrite: boolean;
  /** `peer_inactive` · `direct_not_allowed` · `null`. */
  writeBlock: string | null;
  directPair: string | null;
};

// ─────────────────────────────────────────────────────────────────────────────
// Xabar
// ─────────────────────────────────────────────────────────────────────────────

export type StaffOrderRef = { id: string; orderNumber: string };

/** Xabardagi zakaz kartasi (185 §3.8) — `visible: false` bo'lsa faqat raqam. */
export type StaffMessageOrder = StaffOrderRef & {
  status?: string | null;
  clientName?: string | null;
  payableAmount?: number | null;
  visible?: boolean | null;
};

export type StaffSender = {
  userId: number | null;
  /** O'rin id si (`sender.operator_id` = `chief/me.seat.id`, 192 §2.4); bermasa `null`. */
  operatorId: number | null;
  fullName: string;
  username: string;
  /** `logist` · `admin` · `operator` · `chief` (snapshot). */
  role: string;
  avatarUrl: string | null;
  kind: StaffPeerKind;
};

export type StaffFile = {
  url: string;
  name: string | null;
  size: number | null;
  /** Ovozli xabar uzunligi, soniya. */
  duration: number | null;
  mimeType: string | null;
  width?: number | null;
  height?: number | null;
  /** Rasm/video kichik nusxasi (185 §3.5). */
  thumbnailUrl?: string | null;
  /** Ovoz to'lqini 0..100; bo'sh — `[]`. */
  waveform?: number[];
};

export type StaffMessageReply = {
  id: number;
  text: string;
  kind: string;
  senderName: string | null;
  /** Javob berilgan xabar o'chirilgan (185 §3.5). */
  isDeleted?: boolean;
};

/** Yuborilayotgan xabar — qayta urinish shu ma'lumot bilan (o'sha `client_id`). */
export type StaffOutbox = {
  clientId: string;
  file: File | Blob | null;
  fileName: string | null;
  duration: number | null;
  replyToId: number | null;
  orderId: string | null;
  error: string | null;
};

export type StaffMessage = {
  id: number;
  channelId: number;
  kind: string;
  text: string;
  createdAt: string;
  editedAt: string | null;
  isDeleted: boolean;
  isMine: boolean;
  sender: StaffSender | null;
  replyTo: StaffMessageReply | null;
  file: StaffFile | null;
  isRead: boolean;
  order: StaffMessageOrder | null;
  clientId: string | null;
  /** Server huquqi (185 §3.6); eski server — `null`. */
  canEdit: boolean | null;
  canDelete: boolean | null;
  editableUntil: string | null;
  /** Reaksiyalar (157 §5) — tartib serverniki; yo'q — `[]`. */
  reactions: MessageReaction[];
  /** Mahalliy nusxa: yuborilmoqda / yuborilmadi. */
  pending?: boolean;
  failed?: boolean;
  outbox?: StaffOutbox;
};

export type StaffMessagesPage = {
  messages: StaffMessage[];
  hasMore: boolean;
  /** Keyingi (eskiroq) sahifa kursori — `before_id`. */
  oldestId: number | null;
};

// ─────────────────────────────────────────────────────────────────────────────
// O'qish
// ─────────────────────────────────────────────────────────────────────────────

function asKnownBool(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

/** Ro'yxatdagi oxirgi xabar o'chirilgan (`deleted` yoki `is_deleted`). */
export function isDeletedPreview(raw: Record<string, unknown>): boolean {
  return raw.deleted === true || raw.is_deleted === true;
}

function positiveOrNull(value: number | null): number | null {
  return value !== null && value > 0 ? value : null;
}

export function parsePeerKind(raw: unknown): StaffPeerKind {
  const kind = asString(raw).toLowerCase();
  if (kind === "courier") return "courier";
  if (kind === "chief") return "chief";
  return "staff";
}

/** `{id, name}` — id'siz blok `null`. */
export function mapFilialRef(raw: unknown): StaffFilialRef | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  return id === null ? null : { id, name: asString(raw.name) };
}

export function mapStaffPeer(raw: unknown): StaffPeer | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id ?? raw.peer_id);
  if (id === null) return null;
  const peer: StaffPeer = {
    id,
    kind: parsePeerKind(raw.peer_kind ?? raw.kind),
    fullName: asString(raw.full_name ?? raw.name),
    avatarUrl: staffAvatarUrl(raw),
  };
  if (raw.role_label !== undefined) peer.roleLabel = asOptionalString(raw.role_label)?.trim() || null;
  if (raw.filial !== undefined) peer.filial = mapFilialRef(raw.filial);
  if (raw.is_active !== undefined) peer.isActive = asBool(raw.is_active, true);
  return peer;
}

function mapChannelState(raw: unknown): StaffChannelState {
  const me = asRecord(raw);
  return {
    pinned: asBool(me.pinned),
    muted: asBool(me.muted),
    hidden: asBool(me.hidden),
    markedUnread: asBool(me.marked_unread),
  };
}

/** Kanal javobi: `{success, channel}` ham, kanalning o'zi ham. */
export function mapStaffChannel(raw: unknown): StaffChannel {
  const outer = asRecord(raw);
  const json = isRecord(outer.channel) ? outer.channel : outer;
  const last = json.last_message;
  return {
    id: asInt(json.id),
    kind: asString(json.kind) || "direct",
    title: asString(json.title),
    peer: mapStaffPeer(json.peer),
    unread: Math.max(0, asInt(json.unread ?? json.unread_count)),
    lastMessage: isRecord(last)
      ? {
          id: asOptionalInt(last.id),
          text: asString(last.text),
          at: asOptionalString(last.at ?? last.created_at),
          by: asOptionalString(last.by),
          deleted: isDeletedPreview(last),
        }
      : null,
    state: mapChannelState(json.me),
    canWrite: asBool(json.can_write, true),
    writeBlock: asOptionalString(json.write_block),
    directPair: asOptionalString(json.direct_pair),
  };
}

function mapSender(raw: unknown): StaffSender | null {
  if (!isRecord(raw)) return null;
  return {
    userId: asOptionalInt(raw.user_id ?? raw.id),
    operatorId: asOptionalInt(raw.operator_id),
    fullName: asString(raw.full_name ?? raw.name),
    username: asString(raw.username),
    role: asString(raw.role).toLowerCase(),
    avatarUrl: staffAvatarUrl(raw),
    kind: parsePeerKind(raw.kind),
  };
}

function mapFile(raw: unknown): StaffFile | null {
  if (!isRecord(raw)) {
    const url = asOptionalString(raw);
    return url
      ? { url: resolveMediaUrl(url), name: url.split("/").pop()?.split("?")[0] ?? null, size: null, duration: null, mimeType: null }
      : null;
  }
  const url = asString(raw.url ?? raw.file ?? raw.file_url);
  if (!url) return null;
  const thumb = asOptionalString(raw.thumbnail_url ?? raw.thumb);
  return {
    url: resolveMediaUrl(url),
    name: asOptionalString(raw.name ?? raw.file_name) ?? (url.split("/").pop()?.split("?")[0] || null),
    size: asOptionalNumber(raw.size ?? raw.file_size),
    duration: fileDuration(raw),
    mimeType: asOptionalString(raw.mime_type ?? raw.mime ?? raw.content_type),
    width: positiveOrNull(asOptionalInt(raw.width)),
    height: positiveOrNull(asOptionalInt(raw.height)),
    thumbnailUrl: thumb ? resolveMediaUrl(thumb) : null,
    waveform: asArray(raw.waveform).flatMap((value) => {
      const level = asOptionalNumber(value);
      return level === null ? [] : [Math.max(0, Math.min(100, level))];
    }),
  };
}

/**
 * Soniya: `duration`, bo'lmasa `duration_ms` (205 A3 — server keyin to'ldiradi).
 * `duration` butun son: bir soniyadan qisqa ovozda `0` — aniq qiymat `duration_ms` da.
 */
function fileDuration(raw: Record<string, unknown>): number | null {
  const seconds = asOptionalNumber(raw.duration);
  if (seconds !== null && seconds > 0) return seconds;
  const ms = asOptionalNumber(raw.duration_ms);
  return ms !== null && ms > 0 ? ms / 1000 : seconds;
}

/**
 * Ovoz ma'lumoti keyin keladi (205 A3): POST javobida `waveform: []`, so'ng
 * `staff_message_updated` va tarix to'liq nusxani beradi. Ikki nusxa
 * qo'shilganda bo'sh to'lqin yoki davomiylik to'liq nusxani o'chirmaydi.
 * Fayl almashgan bo'lsa (boshqa manzil) — `next` o'zgarmaydi.
 */
export function withServerVoiceData(next: StaffFile | null, other: StaffFile | null | undefined): StaffFile | null {
  if (!next || !other || next.url !== other.url) return next;
  const waveform = next.waveform?.length ? next.waveform : other.waveform?.length ? other.waveform : next.waveform;
  const duration = next.duration ?? other.duration;
  if (waveform === next.waveform && duration === next.duration) return next;
  return { ...next, waveform, duration };
}

function mapOrderRef(raw: unknown): StaffOrderRef | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  return id ? { id, orderNumber: asString(raw.order_number) } : null;
}

/** Zakaz kartasi faqat `visible` kelganda — aks holda oddiy belgi (`{id, order_number}`). */
function mapMessageOrder(raw: unknown): StaffMessageOrder | null {
  const ref = mapOrderRef(raw);
  if (!ref || !isRecord(raw)) return null;
  if (raw.visible === undefined) return ref;
  return {
    ...ref,
    status: asOptionalString(raw.status),
    clientName: asOptionalString(raw.client_name),
    payableAmount: asOptionalNumber(raw.payable_amount),
    visible: asKnownBool(raw.visible),
  };
}

/**
 * Kim «men» (192 §2.4): `seatId` — o'rin id si (`chief/me.seat.id`, xabarda
 * `sender.operator_id`), `userId` — foydalanuvchi id si (`chief/me.seat.user_id`,
 * xabarda `sender.id`). Faqat `is_mine` kelmagan javob uchun zaxira.
 */
export type ChatSelf = { seatId: number | null; userId: number | null };

export const NO_CHAT_SELF: ChatSelf = { seatId: null, userId: null };

/**
 * «Mening xabarim»: `is_mine` asosiy (server uni har qabul qiluvchiga alohida
 * qo'yadi, REST va WS da). Kelmasa — `sender.operator_id == seat.id` yoki
 * `sender.id == seat.user_id`; ikkalasi ham noma'lum — `false` (avvalgidek).
 */
export function isOwnStaffMessage(isMine: unknown, sender: StaffSender | null, self: ChatSelf): boolean {
  if (isMine !== undefined && isMine !== null) return asBool(isMine);
  if (!sender) return false;
  if (self.seatId !== null && sender.operatorId === self.seatId) return true;
  return self.userId !== null && sender.userId === self.userId;
}

export function mapStaffMessage(raw: unknown, self: ChatSelf = NO_CHAT_SELF): StaffMessage {
  const outer = asRecord(raw);
  const json = isRecord(outer.message) ? outer.message : outer;
  const reply = json.reply_to;
  const deleted = asBool(json.is_deleted);
  const sender = mapSender(json.sender);
  return {
    id: asInt(json.id),
    channelId: asInt(json.channel_id ?? json.channel),
    kind: asString(json.kind) || "text",
    text: asString(json.text),
    createdAt: asString(json.created_at),
    editedAt: asOptionalString(json.edited_at),
    isDeleted: deleted,
    isMine: isOwnStaffMessage(json.is_mine, sender, self),
    sender,
    replyTo: isRecord(reply)
      ? {
          id: asInt(reply.id),
          text: asString(reply.text),
          kind: asString(reply.kind) || "text",
          senderName: mapSender(reply.sender)?.fullName ?? asOptionalString(reply.sender_name),
          isDeleted: asBool(reply.deleted ?? reply.is_deleted),
        }
      : null,
    // O'chirilgan xabarda fayl qaytmaydi (185 §3.5).
    file: deleted ? null : mapFile(json.file),
    isRead: asBool(json.is_read),
    order: mapMessageOrder(json.order),
    clientId: asOptionalString(json.client_id),
    canEdit: asKnownBool(json.can_edit),
    canDelete: asKnownBool(json.can_delete),
    editableUntil: asOptionalString(json.editable_until),
    reactions: deleted ? [] : mapReactions(json.reactions),
  };
}

/** `{messages, has_more, oldest_id}`; yalang'och massiv ham o'qiladi. */
export function mapStaffMessagesPage(raw: unknown, self: ChatSelf = NO_CHAT_SELF): StaffMessagesPage {
  const json = asRecord(raw);
  const items = Array.isArray(raw) ? raw : asArray(json.messages ?? json.results);
  return {
    messages: items.map((item) => mapStaffMessage(item, self)).filter((message) => message.id !== 0),
    hasMore: asBool(json.has_more),
    oldestId: asOptionalInt(json.oldest_id),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Qoidalar
// ─────────────────────────────────────────────────────────────────────────────

/** Logist ↔ bosh kuryer lichkasi: juftlik belgisi yoki suhbatdosh turi bo'yicha. */
export function isChiefPairChannel(channel: Pick<StaffChannel, "kind" | "directPair" | "peer">): boolean {
  if (channel.kind.toLowerCase() !== "direct") return false;
  return channel.directPair === LOGIST_CHIEF_PAIR || channel.peer?.kind === "chief" || channel.peer?.kind === "staff";
}

/** Kuryerlar guruhi (hujjat 228) — lichka emas: sarlavhasi va a'zolari o'zicha. */
export function isTeamChannel(channel: Pick<StaffChannel, "kind">): boolean {
  return channel.kind.toLowerCase() === "team";
}

/** Mahalliy (serverda hali yo'q) xabar. */
export function isLocalStaffMessage(message: StaffMessage): boolean {
  return message.id <= 0 || Boolean(message.pending || message.failed);
}

/** Eski server uchun tahrir oynasi (`can_edit` ham, `edit_anytime` ham yo'q) — o'z matni, 15 daqiqa. */
export const STAFF_EDIT_WINDOW_MS = 15 * 60 * 1000;

/** Xabar amallari qoidasi uchun server holati. */
export type StaffMessageRules = {
  /** Server `features` da `edit_anytime` bor (javob 235-F §4.4). */
  editAnytime?: boolean;
  now?: number;
};

/**
 * Tahrir — faqat o'z xabari.
 *
 * `edit_anytime` (235-F §4): o'z xabari, o'chirilmagan va tizim xabari emas —
 * har doim, lichkada ham, kuryerlar guruhida ham. Xabardagi `can_edit` ga
 * qaralmaydi: deploy paytida soket eski nusxadan `can_edit: false` olib
 * kelishi mumkin, REST esa to'g'ri (§16.3) — tugma yo'qolmasin.
 *
 * Kalit yo'q (bugungi prod) — avvalgidek: server `can_edit` bersa o'sha (juftlikda
 * 48 soat, izoh ham; `editable_until` — sahifa ochiq turganda muddat o'tishi
 * mumkin), bermasa o'z matni 15 daqiqa.
 */
export function canEditStaffMessage(message: StaffMessage, rules: StaffMessageRules = {}): boolean {
  if (!message.isMine || message.isDeleted || isLocalStaffMessage(message)) return false;
  if (message.kind === "system") return false;
  if (rules.editAnytime) return true;

  const now = rules.now ?? Date.now();
  if (message.canEdit !== null) {
    if (!message.canEdit) return false;
    const until = parseDate(message.editableUntil)?.getTime();
    return until === undefined || now < until;
  }
  if (message.kind !== "text") return false;
  const created = parseDate(message.createdAt)?.getTime();
  return created !== undefined && now - created < STAFF_EDIT_WINDOW_MS;
}

/**
 * O'chirish: `edit_anytime` (235-F §4.1) — o'z xabari har doim (soketdagi eski
 * bayroqqa qaralmaydi, §16.3). Aks holda server `can_delete` bersa — o'sha;
 * bermasa — faqat o'z xabari.
 */
export function canDeleteStaffMessage(message: StaffMessage, rules: Pick<StaffMessageRules, "editAnytime"> = {}): boolean {
  if (message.isDeleted || message.kind === "system" || isLocalStaffMessage(message)) return false;
  if (rules.editAnytime && message.isMine) return true;
  if (message.canDelete !== null) return message.canDelete;
  return message.isMine;
}

/** Matn chegarasi — faqat juftlikda (bosh kuryerning hamma lichkasi shu). */
export function isStaffTextTooLong(text: string): boolean {
  return text.trim().length > STAFF_TEXT_LIMIT;
}

const ROLE_LABELS: Record<string, string> = {
  logist: "Logist",
  admin: "Admin",
  operator: "Operator",
  chief: "Bosh kuryer",
  courier: "Kuryer",
  owner: "Rahbar",
};

export function staffRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? "";
}

/** Fayl hajmi chegaralari (185 §3.7) — yuborishdan oldin tekshiriladi. */
const SIZE_LIMITS: Record<string, number> = {
  image: 10 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  audio: 15 * 1024 * 1024,
  file: 25 * 1024 * 1024,
};

export function staffSizeLimit(kind: string): number {
  return SIZE_LIMITS[kind] ?? SIZE_LIMITS.file!;
}

/** Fayl turi `File` dan — server ham shunday aniqlaydi. */
export function staffKindForFile(file: File | Blob): "image" | "video" | "audio" | "file" {
  const type = file.type.toLowerCase();
  if (type.startsWith("image/") && !type.startsWith("image/svg")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";
  return "file";
}

/**
 * Juftlikda taqiqlangan fayllar (185 §3.7): dastur va brauzerda ishga
 * tushadigan sahifalar. Server baribir tekshiradi (`415 unsupported_file`).
 */
const BLOCKED_EXTENSIONS = new Set([
  "exe", "msi", "msix", "msixbundle", "appx", "appxbundle", "bat", "cmd", "com", "scr", "pif",
  "ps1", "psm1", "vbs", "vbe", "js", "mjs", "jse", "wsf", "wsh", "jar", "sh", "apk", "xapk", "apks",
  "lnk", "dll", "hta", "reg", "cpl", "dmg", "pkg", "deb", "rpm", "html", "htm", "xhtml", "svg", "php",
]);

/** Taqiqlangan MIME: SVG, HTML/XHTML, Windows dasturi, JavaScript. */
function isBlockedMime(mimeType: string): boolean {
  const mime = mimeType.toLowerCase();
  return (
    mime.startsWith("image/svg") ||
    mime === "text/html" ||
    mime.startsWith("application/xhtml") ||
    mime === "application/x-msdownload" ||
    mime === "text/javascript"
  );
}

export function isBlockedStaffFile(name: string, mimeType: string): boolean {
  const clean = name.trim().replace(/[.\s]+$/, "").toLowerCase();
  const extension = clean.includes(".") ? clean.slice(clean.lastIndexOf(".") + 1) : "";
  return BLOCKED_EXTENSIONS.has(extension) || isBlockedMime(mimeType);
}

// ─────────────────────────────────────────────────────────────────────────────
// Yuborilayotgan xabar
// ─────────────────────────────────────────────────────────────────────────────

/** Idempotent kalit (185 §3.7) — UUID v4; `randomUUID` yo'q joyda `getRandomValues`. */
export function newStaffClientId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof cryptoApi?.getRandomValues === "function") cryptoApi.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let tempId = 0;

export type PendingStaffInput = {
  channelId: number;
  text: string;
  file: File | Blob | null;
  fileName?: string | null;
  duration: number | null;
  replyTo: StaffMessage | null;
  order: StaffOrderRef | null;
};

/** Yuborishdan OLDIN lentaga tushadigan nusxa (manfiy id, `blob:` oldindan ko'rish). */
export function createPendingStaffMessage(input: PendingStaffInput): StaffMessage {
  const clientId = newStaffClientId();
  const { file } = input;
  tempId -= 1;
  const fileName = input.fileName ?? (file instanceof File ? file.name : null) ?? "fayl";
  return {
    id: tempId,
    channelId: input.channelId,
    kind: file ? staffKindForFile(file) : "text",
    text: input.text.trim(),
    createdAt: new Date().toISOString(),
    editedAt: null,
    isDeleted: false,
    isMine: true,
    sender: null,
    replyTo: input.replyTo
      ? {
          id: input.replyTo.id,
          text: input.replyTo.text,
          kind: input.replyTo.kind,
          senderName: input.replyTo.isMine ? null : (input.replyTo.sender?.fullName ?? null),
        }
      : null,
    file: file
      ? {
          url: typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : "",
          name: fileName,
          size: file.size,
          duration: input.duration,
          mimeType: file.type || null,
        }
      : null,
    isRead: false,
    order: input.order,
    clientId,
    canEdit: null,
    canDelete: null,
    editableUntil: null,
    reactions: [],
    pending: true,
    outbox: {
      clientId,
      file,
      fileName: file ? fileName : null,
      duration: input.duration,
      replyToId: input.replyTo?.id ?? null,
      orderId: input.order?.id ?? null,
      error: null,
    },
  };
}

/** Soketdan kelgan o'z xabarim — shu mahalliy nusxaning aks-sadosimi (`client_id` bo'yicha). */
export function matchesPendingStaffMessage(pending: StaffMessage, incoming: StaffMessage): boolean {
  if (!pending.pending || pending.channelId !== incoming.channelId) return false;
  if (pending.clientId && incoming.clientId) return pending.clientId === incoming.clientId;
  return pending.kind === incoming.kind && pending.text === incoming.text && incoming.isMine;
}
