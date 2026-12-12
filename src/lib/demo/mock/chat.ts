import { DEMO_FILIALS } from "@/lib/demo/mock/dataset";

import { demoDb, districtName } from "./db";
import type { DemoOrderRow } from "./db";
import { DEMO_CHIEF } from "./fixtures";

/**
 * Demo: logistlar bilan chat (hujjat 179, javob 185 §3). Javoblar backend
 * shaklida (`peers/`, `channels/direct/`, `messages/`, `lookup/`…), ya'ni
 * ekranlar o'sha `fromJson` bilan o'qiydi. Soket yo'q; fayl (multipart) demo
 * so'roviga yetib kelmaydi — fayl yuborish demoda xato bilan qaytadi.
 */

type Request = {
  method: "get" | "post" | "put" | "patch" | "delete";
  path: string;
  searchParams?: Record<string, string | number | boolean | null | undefined>;
  json?: unknown;
};
type Response = { status: number; data: unknown };
type ChatRoute = [method: Request["method"], pattern: RegExp, handle: (request: Request, match: RegExpMatchArray) => Response];

const ok = (data: unknown): Response => ({ status: 200, data });
const fail = (status: number, code: string): Response => ({ status, data: { code } });

const TEXT_LIMIT = 4096;
const EDIT_WINDOW_MS = 48 * 60 * 60 * 1000;

type DemoLogist = { id: number; fullName: string; filialId: number };
type DemoMessage = {
  id: number;
  channelId: number;
  mine: boolean;
  text: string;
  createdAt: Date;
  editedAt: Date | null;
  deleted: boolean;
  replyTo: number | null;
  orderId: string | null;
  clientId: string | null;
};
type DemoChannel = {
  id: number;
  logistId: number;
  pinned: boolean;
  muted: boolean;
  /** Men o'qigan oxirgi xabar. */
  readByMe: number;
  /** Logist o'qigan oxirgi xabar — ✓✓. */
  readByPeer: number;
};

const LOGISTS: readonly DemoLogist[] = [
  { id: 501, fullName: "Dilnoza Karimova", filialId: DEMO_FILIALS[0]?.id ?? 1 },
  { id: 502, fullName: "Jasur Rahimov", filialId: DEMO_FILIALS[1]?.id ?? 2 },
  { id: 503, fullName: "Malika Usmonova", filialId: DEMO_FILIALS[2]?.id ?? 3 },
];

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

const state = (() => {
  const firstOrder: DemoOrderRow | undefined = demoDb.orders[0];
  const channels: DemoChannel[] = [{ id: 7001, logistId: 501, pinned: false, muted: false, readByMe: 9002, readByPeer: 9003 }];
  const messages: DemoMessage[] = [
    {
      id: 9001,
      channelId: 7001,
      mine: false,
      text: "Assalomu alaykum! Bugungi Farg'ona zakazlari sizga o'tkazildi.",
      createdAt: minutesAgo(180),
      editedAt: null,
      deleted: false,
      replyTo: null,
      orderId: null,
      clientId: null,
    },
    {
      id: 9002,
      channelId: 7001,
      mine: false,
      text: "Shu zakaz mijozi kechroq olishini so'radi",
      createdAt: minutesAgo(178),
      editedAt: null,
      deleted: false,
      replyTo: null,
      orderId: firstOrder?.id ?? null,
      clientId: null,
    },
    {
      id: 9003,
      channelId: 7001,
      mine: true,
      text: "Rahmat, kuryerga aytaman.",
      createdAt: minutesAgo(170),
      editedAt: null,
      deleted: false,
      replyTo: 9002,
      orderId: null,
      clientId: null,
    },
    {
      id: 9004,
      channelId: 7001,
      mine: false,
      text: firstOrder ? `Yana bitta: ${firstOrder.number} — manzil aniqlansin` : "Manzil aniqlansin",
      createdAt: minutesAgo(12),
      editedAt: null,
      deleted: false,
      replyTo: null,
      orderId: null,
      clientId: null,
    },
  ];
  return { channels, messages, nextChannelId: 7100, nextMessageId: 9100 };
})();

function body(request: Request): Record<string, unknown> {
  return request.json && typeof request.json === "object" ? (request.json as Record<string, unknown>) : {};
}

function logistOf(id: number): DemoLogist | undefined {
  return LOGISTS.find((logist) => logist.id === id);
}

function filialJson(id: number) {
  const filial = DEMO_FILIALS.find((item) => item.id === id);
  return filial ? { id: filial.id, name: filial.name } : null;
}

function peerJson(logist: DemoLogist) {
  return {
    peer_kind: "staff",
    peer_id: logist.id,
    id: logist.id,
    full_name: logist.fullName,
    avatar: null,
    role_label: "Logist",
    filial: filialJson(logist.filialId),
    is_active: true,
    is_online: null,
    last_seen_at: null,
  };
}

function channelMessages(channelId: number): DemoMessage[] {
  return state.messages.filter((message) => message.channelId === channelId);
}

function unreadOf(channel: DemoChannel): number {
  return channelMessages(channel.id).filter((message) => !message.mine && !message.deleted && message.id > channel.readByMe).length;
}

function lastOf(channel: DemoChannel): DemoMessage | undefined {
  return channelMessages(channel.id)
    .filter((message) => !message.deleted)
    .at(-1);
}

function orderCard(orderId: string | null) {
  if (!orderId) return null;
  const order = demoDb.orders.find((item) => item.id === orderId);
  if (!order) return { id: orderId, order_number: "", visible: false };
  return {
    id: order.id,
    order_number: order.number,
    status: order.status,
    client_name: order.client.name,
    payable_amount: order.total,
    visible: true,
  };
}

function messageJson(message: DemoMessage) {
  const channel = state.channels.find((item) => item.id === message.channelId);
  const logist = channel ? logistOf(channel.logistId) : undefined;
  const reply = message.replyTo ? state.messages.find((item) => item.id === message.replyTo) : undefined;
  const editable = message.mine && !message.deleted && Date.now() - message.createdAt.getTime() < EDIT_WINDOW_MS;
  return {
    id: message.id,
    channel_id: message.channelId,
    kind: "text",
    text: message.deleted ? "" : message.text,
    created_at: message.createdAt.toISOString(),
    edited_at: message.editedAt?.toISOString() ?? null,
    is_deleted: message.deleted,
    is_mine: message.mine,
    is_read: message.mine ? message.id <= (channel?.readByPeer ?? 0) : true,
    sender: message.mine
      ? { kind: "chief", user_id: DEMO_CHIEF.id, full_name: DEMO_CHIEF.fullName, role: "chief", avatar: null }
      : { kind: "staff", user_id: logist?.id ?? 0, full_name: logist?.fullName ?? "", role: "logist", avatar: null },
    reply_to: reply
      ? {
          id: reply.id,
          text: reply.deleted ? "" : reply.text,
          kind: "text",
          sender_name: reply.mine ? DEMO_CHIEF.fullName : (logist?.fullName ?? ""),
          deleted: reply.deleted,
        }
      : null,
    file: null,
    order: message.deleted ? null : orderCard(message.orderId),
    client_id: message.clientId,
    can_edit: editable,
    can_delete: message.mine && !message.deleted,
    editable_until: message.mine ? new Date(message.createdAt.getTime() + EDIT_WINDOW_MS).toISOString() : null,
  };
}

function channelJson(channel: DemoChannel) {
  const logist = logistOf(channel.logistId);
  const last = lastOf(channel);
  return {
    id: channel.id,
    kind: "direct",
    direct_pair: "logist_chief",
    title: logist?.fullName ?? "",
    peer: logist ? peerJson(logist) : null,
    unread_count: unreadOf(channel),
    last_message: last ? { text: last.text, kind: "text", created_at: last.createdAt.toISOString() } : null,
    me: { pinned: channel.pinned, muted: channel.muted, hidden: false, marked_unread: false },
    can_write: true,
    write_block: null,
  };
}

/**
 * Lichkalar ro'yxati — demoda faqat `features` uchun (235-F §4.4). Demo prod
 * kabi: `edit_anytime` yo'q, tahrir 48 soat (`EDIT_WINDOW_MS`).
 */
function directChannels(request: Request): Response {
  const limit = Number(request.searchParams?.limit) || state.channels.length;
  return ok({
    success: true,
    channels: state.channels.slice(0, limit).map(channelJson),
    features: ["chief_chat", "peers", "lookup", "client_id", "message_perms"],
  });
}

function peers(): Response {
  const rows = LOGISTS.map((logist) => {
    const channel = state.channels.find((item) => item.logistId === logist.id);
    const last = channel ? lastOf(channel) : undefined;
    return {
      ...peerJson(logist),
      regions: [],
      all_regions: false,
      channel: channel
        ? {
            id: channel.id,
            unread: unreadOf(channel),
            pinned: channel.pinned,
            muted: channel.muted,
            can_write: true,
            last_message: last
              ? {
                  text: last.text,
                  kind: "text",
                  created_at: last.createdAt.toISOString(),
                  is_mine: last.mine,
                  is_read: last.mine ? last.id <= channel.readByPeer : true,
                }
              : null,
          }
        : null,
      _at: last?.createdAt.getTime() ?? 0,
    };
  });
  // Tartib serverdagidek: qadalgan → oxirgi xabar → ism.
  rows.sort(
    (a, b) =>
      Number(b.channel?.pinned ?? false) - Number(a.channel?.pinned ?? false) ||
      b._at - a._at ||
      a.full_name.localeCompare(b.full_name),
  );
  return ok({
    peers: rows.map((row) => {
      const copy: Partial<typeof row> = { ...row };
      delete copy._at;
      return copy;
    }),
  });
}

function openDirect(request: Request): Response {
  const peerId = Number(body(request).peer_id);
  if (!logistOf(peerId)) return fail(404, "peer_not_found");
  let channel = state.channels.find((item) => item.logistId === peerId);
  if (!channel) {
    state.nextChannelId += 1;
    channel = { id: state.nextChannelId, logistId: peerId, pinned: false, muted: false, readByMe: 0, readByPeer: 0 };
    state.channels.push(channel);
  }
  return ok({ success: true, channel: channelJson(channel) });
}

function channelOr404(id: number): DemoChannel | Response {
  return state.channels.find((item) => item.id === id) ?? fail(404, "channel_not_found");
}

function listMessages(request: Request, channelId: number): Response {
  const channel = channelOr404(channelId);
  if ("status" in channel) return channel;
  const limit = Number(request.searchParams?.limit ?? 40) || 40;
  const before = Number(request.searchParams?.before_id ?? 0);
  const all = channelMessages(channelId).filter((message) => !before || message.id < before);
  const page = all.slice(-limit);
  return ok({ messages: page.map(messageJson), has_more: all.length > page.length, oldest_id: page[0]?.id ?? null });
}

function sendMessage(request: Request, channelId: number): Response {
  const channel = channelOr404(channelId);
  if ("status" in channel) return channel;
  const json = body(request);
  // Fayl (multipart) demo so'roviga yetib kelmaydi.
  if (request.json === undefined) return fail(400, "demo_files_unsupported");
  const text = String(json.text ?? "").trim();
  const clientId = typeof json.client_id === "string" ? json.client_id : null;
  if (clientId) {
    const existing = state.messages.find((message) => message.clientId === clientId);
    if (existing) return ok(messageJson(existing));
  }
  if (!text) return fail(400, "text_required");
  if (text.length > TEXT_LIMIT) return fail(400, "text_too_long");
  state.nextMessageId += 1;
  const message: DemoMessage = {
    id: state.nextMessageId,
    channelId,
    mine: true,
    text,
    createdAt: new Date(),
    editedAt: null,
    deleted: false,
    replyTo: Number(json.reply_to) || null,
    orderId: typeof json.order_id === "string" ? json.order_id : null,
    clientId,
  };
  state.messages.push(message);
  channel.readByMe = message.id;
  return ok(messageJson(message));
}

function messageOr404(id: number): DemoMessage | Response {
  return state.messages.find((item) => item.id === id) ?? fail(404, "message_not_found");
}

function editMessage(request: Request, id: number): Response {
  const message = messageOr404(id);
  if ("status" in message) return message;
  if (!message.mine) return fail(403, "not_your_message");
  if (Date.now() - message.createdAt.getTime() >= EDIT_WINDOW_MS) return fail(400, "edit_window_closed");
  const text = String(body(request).text ?? "").trim();
  if (!text) return fail(400, "text_required");
  if (text.length > TEXT_LIMIT) return fail(400, "text_too_long");
  message.text = text;
  message.editedAt = new Date();
  return ok(messageJson(message));
}

function deleteMessage(id: number): Response {
  const message = messageOr404(id);
  if ("status" in message) return message;
  if (!message.mine) return fail(403, "not_your_message");
  message.deleted = true;
  return ok({ success: true });
}

function markRead(request: Request, channelId: number): Response {
  const channel = channelOr404(channelId);
  if ("status" in channel) return channel;
  const id = Number(body(request).message_id) || 0;
  channel.readByMe = Math.max(channel.readByMe, id);
  return ok({ success: true });
}

function patchMe(request: Request, channelId: number): Response {
  const channel = channelOr404(channelId);
  if ("status" in channel) return channel;
  const json = body(request);
  if (typeof json.pinned === "boolean") channel.pinned = json.pinned;
  if (typeof json.muted === "boolean") channel.muted = json.muted;
  return ok({ success: true, me: channelJson(channel).me });
}

function unreadCount(): Response {
  const loud = state.channels.filter((channel) => !channel.muted);
  const muted = state.channels.filter((channel) => channel.muted);
  const sum = (list: DemoChannel[]) => list.reduce((total, channel) => total + unreadOf(channel), 0);
  return ok({
    unread: sum(loud),
    channels: loud.filter((channel) => unreadOf(channel) > 0).length,
    order_channels: 0,
    muted_unread: sum(muted),
    marked_unread: 0,
    mentions: 0,
  });
}

function lookup(request: Request): Response {
  const number = String(request.searchParams?.order_number ?? "").trim().replace(/^#/, "").toLowerCase();
  const phone = String(request.searchParams?.phone ?? "").replace(/\D/g, "").slice(-9);
  const found = demoDb.orders.filter((order) =>
    number ? order.number.toLowerCase().includes(number) : phone ? order.client.phone.replace(/\D/g, "").endsWith(phone) : false,
  );
  const visible = found.slice(0, 20);
  return ok({
    count: found.length,
    hidden_count: 0,
    orders: visible.map((order) => ({
      id: order.id,
      order_number: order.number,
      status: order.status,
      client_name: order.client.name,
      phone: order.client.phone,
      district_name: districtName(order.district),
      created_at: order.createdAt.toISOString(),
      payable_amount: order.total,
      courier: null,
      sales_filial: null,
    })),
  });
}

function forward(request: Request, id: number): Response {
  const source = messageOr404(id);
  if ("status" in source) return source;
  const ids = Array.isArray(body(request).channel_ids) ? (body(request).channel_ids as unknown[]).map(Number) : [];
  const created = ids.flatMap((channelId) => {
    if (!state.channels.some((channel) => channel.id === channelId)) return [];
    state.nextMessageId += 1;
    const copy: DemoMessage = { ...source, id: state.nextMessageId, channelId, mine: true, createdAt: new Date(), editedAt: null, replyTo: null, clientId: null };
    state.messages.push(copy);
    return [messageJson(copy)];
  });
  return created.length > 0 ? ok({ messages: created }) : fail(403, "forward_not_allowed");
}

export const CHAT_ROUTES: ChatRoute[] = [
  ["get", /^\/staff-chat\/peers\/$/, peers],
  ["get", /^\/staff-chat\/lookup\/$/, lookup],
  ["get", /^\/staff-chat\/unread-count\/$/, unreadCount],
  ["get", /^\/staff-chat\/channels\/$/, directChannels],
  ["post", /^\/staff-chat\/channels\/direct\/$/, openDirect],
  ["get", /^\/staff-chat\/channels\/(\d+)\/$/, (_, match) => {
    const channel = channelOr404(Number(match[1]));
    return "status" in channel ? channel : ok({ channel: channelJson(channel) });
  }],
  ["get", /^\/staff-chat\/channels\/(\d+)\/messages\/$/, (request, match) => listMessages(request, Number(match[1]))],
  ["post", /^\/staff-chat\/channels\/(\d+)\/messages\/$/, (request, match) => sendMessage(request, Number(match[1]))],
  ["post", /^\/staff-chat\/channels\/(\d+)\/read\/$/, (request, match) => markRead(request, Number(match[1]))],
  ["patch", /^\/staff-chat\/channels\/(\d+)\/me\/$/, (request, match) => patchMe(request, Number(match[1]))],
  ["patch", /^\/staff-chat\/messages\/(\d+)\/$/, (request, match) => editMessage(request, Number(match[1]))],
  ["delete", /^\/staff-chat\/messages\/(\d+)\/$/, (_, match) => deleteMessage(Number(match[1]))],
  ["post", /^\/staff-chat\/messages\/(\d+)\/forward\/$/, (request, match) => forward(request, Number(match[1]))],
];
