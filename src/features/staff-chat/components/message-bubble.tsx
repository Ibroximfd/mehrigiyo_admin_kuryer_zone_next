"use client";

import { Check, CheckCheck, Clock, FileText, Receipt, RotateCw, Trash2 } from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import { ChatMessageContextMenu, ChatMessageToolbar } from "@/components/kit/chat-message-menu";
import type { ChatMenuModel } from "@/components/kit/chat-message-menu";
import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { LinkifiedText } from "@/components/kit/linkified-text";
import { MessageReactions } from "@/components/kit/message-reactions";
import { StatusPill } from "@/components/kit/status-pill";
import { shortOrderNumber } from "@/features/chief/order-view";
import { orderStatusInfo } from "@/features/orders/types";
import { avatarHueOf } from "@/lib/avatar-hue";
import { formatClock, formatSom, parseDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { kindLabel } from "../display";
import { formatSize } from "../error-hints";
import { messageMenu } from "../message-menu";
import { myReaction } from "../reactions";
import type { ReactionKind } from "../reactions";
import { isLocalStaffMessage, staffRoleLabel } from "../types";
import type { StaffMessage, StaffMessageOrder, StaffOrderRef } from "../types";
import { VoicePlayer } from "./voice-player";

export type BubbleActions = {
  onReply: (message: StaffMessage) => void;
  onEdit: (message: StaffMessage) => void;
  onDelete: (message: StaffMessage) => void;
  onForward?: (message: StaffMessage) => void;
  /** Reaksiya (Telegram'dagidek) — berilmasa menyuda ham, pufakda ham bosilmaydi. */
  onReact?: (message: StaffMessage, kind: ReactionKind) => void;
  onRetry: (message: StaffMessage) => void;
  onDiscard: (message: StaffMessage) => void;
  onJumpToReply: (messageId: number) => void;
  onOpenOrder: (orderId: string) => void;
  /** Server `features` da `edit_anytime` (235-F §4.4) — o'z xabari muddatsiz tahrirlanadi va o'chiriladi. */
  editAnytime?: boolean;
};

/**
 * Tezkor amallar paneli pufak tepasida (logist saytidagi tor xona joylashuvi):
 * begona xabarda o'ng chetda, o'zimnikida chap chetda. Telefonda (sichqoncha
 * yo'q) panel doim ko'rinsa har xabarning birinchi qatorini yopardi — u yerda
 * yashirin, o'sha menyu uzoq bosish bilan ochiladi (Telegram'dagidek, §16a).
 */
const TOOLBAR_PLACE = {
  theirs: "absolute -top-5 right-2 pointer-coarse:pointer-events-none pointer-coarse:opacity-0",
  mine: "absolute -top-5 left-2 pointer-coarse:pointer-events-none pointer-coarse:opacity-0",
} as const;

/** Rol yorlig'i: logist saytidagidek; bosh kuryer — «Bosh kuryer» (185 §3.5). */
function senderRoleLabel(message: StaffMessage): string {
  const sender = message.sender;
  if (!sender) return "";
  // Guruhda kuryer ham yozadi (228) — rol kelmasa turidan.
  return staffRoleLabel(sender.role) || (sender.kind === "staff" ? sender.role : staffRoleLabel(sender.kind));
}

/**
 * Lichkadagi bitta xabar — logist saytidagi pufak bilan bir xil ko'rinish:
 * begona xabar chapda (avatar, odamning doimiy rangidagi ismi va rol yorlig'i),
 * o'zimniki o'ngda brend rangida, vaqt va ✓/✓✓ bilan. Yuborilayotgani — soat,
 * yiqilgani — qizil hoshiya va ostida «Qayta yuborish / O'chirish».
 * Amallar (reaksiya, javob, nusxa, yo'naltirish, tahrir, o'chirish) — tezkor
 * panel va «…» menyusida; o'ng tugma ham o'sha menyuni ochadi (§16a).
 */
export const MessageBubble = memo(function MessageBubble({
  message,
  showSender,
  actions,
  highlighted = false,
}: {
  message: StaffMessage;
  showSender: boolean;
  actions: BubbleActions;
  highlighted?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  /** O'ng tugma menyusi ochiq — pufak «…» dagidek ajratiladi. */
  const [contextOpen, setContextOpen] = useState(false);

  if (message.kind === "system") return <SystemLine message={message} />;

  const mine = message.isMine;
  const local = isLocalStaffMessage(message);
  const sender = message.sender;
  const personId = sender?.userId ?? null;
  const hue = avatarHueOf(personId, sender?.fullName ?? "");
  const withSender = !mine && showSender;
  const order = message.order && !message.isDeleted ? message.order : null;
  const role = senderRoleLabel(message);
  /*
   * Rasm/video — Telegram'dagidek pufak chetigacha (CRM va logist bilan bir
   * xil): pufak ichki chekkasi ingichka, ism, javob va izoh o'z chekkasi bilan.
   * Izoh va reaksiya bo'lmasa vaqt media ustida kichik plashka bo'lib turadi.
   */
  const media = message.file && (message.kind === "image" || message.kind === "video") ? message.file : null;
  const hasReactions = message.reactions.length > 0;
  const metaOnMedia = media !== null && !message.text && !hasReactions;
  const hasHead = withSender || Boolean(message.replyTo) || order !== null;
  /** Izohsiz, sarlavhasiz rasm/video — pufak foni ham, chizig'i ham ko'rinmaydi (faqat rasm). */
  const mediaOnly = metaOnMedia && !hasHead;
  /** Hujjat (ovozdan tashqari) — ixcham qator, Telegram'dagidek. */
  const fileBubble = Boolean(message.file) && media === null && message.kind !== "audio";
  const reactions = (
    <MessageReactions
      reactions={message.reactions}
      mine={mine}
      onToggle={actions.onReact && !local ? (kind) => actions.onReact?.(message, kind) : undefined}
    />
  );
  const model = bubbleMenuModel(message, actions);
  const selected = menuOpen || contextOpen;

  return (
    <div
      data-message-id={message.id}
      className={cn("group/message flex w-full items-end gap-2.5", mine ? "justify-end" : "justify-start")}
    >
      {!mine ? (
        withSender ? (
          <InitialsAvatar
            name={sender?.fullName ?? ""}
            personId={personId}
            src={sender?.avatarUrl}
            size="md"
            title={sender?.fullName}
          />
        ) : (
          <span aria-hidden className="size-9 shrink-0" />
        )
      ) : null}

      {mine && message.failed ? (
        <span
          aria-hidden
          className="bg-danger text-micro mb-2 flex size-5 shrink-0 items-center justify-center rounded-full font-bold text-white"
        >
          !
        </span>
      ) : null}

      {/* Pufak, uning ostidagi qator va tezkor amallar paneli bitta ustunda —
          o'ng tugma shu ustunda «…» menyusini ochadi (§16a). */}
      <ChatMessageContextMenu model={model} onOpenChange={setContextOpen}>
        <div className={cn("relative flex max-w-4/5 min-w-0 flex-col gap-1", mine ? "items-end" : "items-start")}>
          {message.isDeleted ? (
            <p
              className={cn(
                "border-line text-ink-faint rounded-2xl border border-dashed px-3.5 py-2.5 text-body italic",
                mine ? "rounded-br-sm" : "rounded-bl-sm",
                selected && "ring-brand ring-1",
              )}
            >
              Bu xabar o&apos;chirildi
            </p>
          ) : (
            <div
              className={cn(
                "flex max-w-full flex-col rounded-2xl text-body",
                // Telegram'dagidek: rasm/video pufak chetigacha (ramkasiz), fayl qatori ixcham.
                media ? "w-80 overflow-hidden" : fileBubble ? "gap-1.5 px-3 py-2" : "gap-1.5 px-3.5 py-2.5",
                mine ? "bg-brand text-brand-ink rounded-br-sm" : cn("bg-subtle text-ink rounded-bl-sm", !mediaOnly && "ring-line ring-1"),
                selected && "ring-brand ring-1",
                message.failed && "ring-danger ring-2",
                message.pending && "opacity-90",
                highlighted && "ring-brand ring-2",
              )}
            >
              {hasHead ? (
                <div className={cn("flex flex-col gap-1.5", media && "px-3 pt-2 pb-1.5")}>
                  {withSender ? (
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span data-avatar-hue={hue} data-no-translit className="avatar-fallback bg-transparent! text-dense font-bold">
                        {sender?.fullName || sender?.username || "Xodim"}
                      </span>
                      {role ? (
                        <span
                          data-avatar-hue={hue}
                          className="avatar-fallback inline-flex h-4.5 items-center rounded-sm px-1.5 text-meta font-semibold"
                        >
                          {role}
                        </span>
                      ) : null}
                    </p>
                  ) : null}

                  {message.replyTo ? (
                    <ReplyQuote reply={message.replyTo} mine={mine} onJump={actions.onJumpToReply} />
                  ) : null}

                  {order ? <OrderCard order={order} mine={mine} onOpen={local ? undefined : actions.onOpenOrder} /> : null}
                </div>
              ) : null}

              {media ? (
                <div className="relative">
                  <Attachment file={media} kind={message.kind} mine={mine} pending={Boolean(message.pending)} fullRow framed />
                  {metaOnMedia ? (
                    <MessageMeta
                      message={message}
                      mine={mine}
                      overlay
                      // Video pastida o'ynatgich boshqaruvi — vaqt tepada turadi.
                      className={cn("absolute", message.kind === "video" ? "top-1.5 left-1.5" : "right-1.5 bottom-1.5")}
                    />
                  ) : null}
                </div>
              ) : null}

              {/* Izohsiz rasm/video — vaqt media ustida plashkada; reaksiya bo'lsa shu qatorda. */}
              {metaOnMedia ? null : (
                <div className={cn("flex flex-wrap items-end gap-x-3 gap-y-1.5", media && "px-3 pt-1.5", media && !hasReactions && "pb-2")}>
                  {message.file && !media ? (
                    <Attachment file={message.file} kind={message.kind} mine={mine} pending={Boolean(message.pending)} fullRow={Boolean(message.text)} />
                  ) : null}
                  {message.text ? (
                    <p className="min-w-0 leading-relaxed whitespace-pre-wrap" data-no-translit>
                      <LinkifiedText text={message.text} linkClassName={mine ? "text-link-on-brand" : "text-link"} />
                    </p>
                  ) : null}
                  <MessageMeta message={message} mine={mine} className="ml-auto" />
                </div>
              )}

              {hasReactions ? (
                media ? (
                  <div className="px-3 pt-1.5 pb-2">{reactions}</div>
                ) : (
                  reactions
                )
              ) : null}
            </div>
          )}

          {message.failed ? <FailedActions message={message} onRetry={actions.onRetry} onDiscard={actions.onDiscard} /> : null}

          <ChatMessageToolbar
            model={model}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            className={TOOLBAR_PLACE[mine ? "mine" : "theirs"]}
          />
        </div>
      </ChatMessageContextMenu>
    </div>
  );
});

function SystemLine({ message }: { message: StaffMessage }) {
  const created = parseDate(message.createdAt);
  return (
    <div data-message-id={message.id} className="flex justify-center py-0.5">
      <p className="border-line bg-surface text-ink-muted max-w-4/5 rounded-2xl border px-3 py-1.5 text-center text-meta">
        {message.text || "Tizim xabari"}
        {created ? <span className="tabular font-mono">{` · ${formatClock(created)}`}</span> : null}
      </p>
    </div>
  );
}

/**
 * Vaqt qatori: «o'zgartirilgan», vaqt, o'z xabarida soat / ✓ / ✓✓.
 * `overlay` — rasm/video ustidagi plashka (qoramtir fon, oq yozuv — har rasmda o'qiladi).
 */
function MessageMeta({
  message,
  mine,
  overlay = false,
  className,
}: {
  message: StaffMessage;
  mine: boolean;
  overlay?: boolean;
  className?: string;
}) {
  const created = parseDate(message.createdAt);
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 text-meta leading-5",
        overlay ? "rounded-full bg-black/55 px-2 text-white" : mine ? "text-brand-ink/80" : "text-ink-faint",
        className,
      )}
    >
      {message.editedAt ? <span>o&apos;zgartirilgan</span> : null}
      {created ? <span className="tabular font-mono">{formatClock(created)}</span> : null}
      {mine ? (
        message.pending ? (
          <Clock className="size-3.5" aria-label="Yuborilmoqda" role="img" />
        ) : message.failed ? null : message.isRead ? (
          <CheckCheck className="size-3.5" aria-label="O'qildi" role="img" />
        ) : (
          <Check className="size-3.5" aria-label="Yuborildi" role="img" />
        )
      ) : null}
    </span>
  );
}

/** Javob berilgan xabar — bosilsa asl xabarga o'tiladi; o'chirilgan bo'lsa shunday yoziladi. */
function ReplyQuote({
  reply,
  mine,
  onJump,
}: {
  reply: NonNullable<StaffMessage["replyTo"]>;
  mine: boolean;
  onJump: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onJump(reply.id)}
      title="Asl xabarga o'tish"
      className={cn(
        "focus-visible:ring-brand/45 block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-dense outline-none focus-visible:ring-2",
        "transition-colors duration-(--dur-micro) motion-reduce:transition-none",
        mine ? "bg-brand-ink/12 hover:bg-brand-ink/20" : "bg-brand-soft hover:bg-brand-soft/70",
      )}
    >
      {reply.senderName ? (
        <span className={cn("block font-semibold", mine ? undefined : "text-brand")} data-no-translit>
          {reply.senderName}
        </span>
      ) : null}
      {reply.isDeleted ? (
        <span className={cn("italic", mine ? "text-brand-ink/80" : "text-ink-faint")}>Xabar o&apos;chirildi</span>
      ) : (
        <span className={cn("line-clamp-2", mine ? "text-brand-ink/80" : "text-ink-muted")} data-no-translit>
          {reply.text || kindLabel(reply.kind)}
        </span>
      )}
    </button>
  );
}

/**
 * Zakaz kartasi (185 §3.5): raqam, holat, mijoz, summa. `visible: false` —
 * zakaz sizga ko'rinmaydi: faqat raqam, bosilmaydi. Karta maydonlari kelmagan
 * eski javob — faqat raqam belgisi. Raqamlar serverniki — hisoblanmaydi.
 */
function OrderCard({
  order,
  mine,
  onOpen,
}: {
  order: StaffMessageOrder | StaffOrderRef;
  mine: boolean;
  onOpen?: (orderId: string) => void;
}) {
  const card = order as StaffMessageOrder;
  const number = order.orderNumber ? `#${shortOrderNumber(order.orderNumber)}` : "Zakaz";
  const muted = mine ? "text-brand-ink/80" : "text-ink-muted";
  const box = cn(
    "flex w-full min-w-56 items-start gap-2.5 rounded-lg px-2.5 py-2 text-left",
    mine ? "bg-brand-ink/12" : "bg-surface ring-line ring-1",
  );

  if (card.visible === false) {
    return (
      <div className={box} title={order.orderNumber || undefined}>
        <Receipt className={cn("mt-0.5 size-4 shrink-0", muted)} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="tabular block truncate text-dense font-semibold" data-no-translit>
            {number}
          </span>
          <span className={cn("block text-meta", muted)}>Bu zakaz sizda ko&apos;rinmaydi</span>
        </span>
      </div>
    );
  }

  const status = card.status ? orderStatusInfo(card.status) : null;
  const content = (
    <>
      <Receipt className={cn("mt-0.5 size-4 shrink-0", muted)} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="tabular truncate text-dense font-semibold" data-no-translit>
            {number}
          </span>
          {status ? <StatusPill label={status.label} color={status.color} size="sm" /> : null}
        </span>
        {card.clientName ? (
          <span className={cn("block truncate text-meta", muted)} data-no-translit>
            {card.clientName}
          </span>
        ) : null}
      </span>
      {typeof card.payableAmount === "number" ? (
        <span className="tabular shrink-0 text-dense font-semibold">{formatSom(card.payableAmount)}</span>
      ) : null}
    </>
  );

  if (!onOpen) {
    return (
      <div className={box} title={order.orderNumber || undefined}>
        {content}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(order.id)}
      title={order.orderNumber ? `${order.orderNumber} — zakazni ochish` : "Zakazni ochish"}
      className={cn(
        box,
        "focus-visible:ring-brand/45 outline-none focus-visible:ring-2",
        "transition-colors duration-(--dur-micro) motion-reduce:transition-none",
        mine ? "hover:bg-brand-ink/20" : "hover:bg-subtle",
      )}
    >
      {content}
    </button>
  );
}

/**
 * Xabardagi fayl: rasm (kichik nusxasi, bosilsa asli yangi oynada), video,
 * ovoz va oddiy fayl (nomi, hajmi). Yuborilayotganida mahalliy nusxa ko'rinadi.
 */
function Attachment({
  file,
  kind,
  mine,
  pending,
  fullRow,
  framed = false,
}: {
  file: NonNullable<StaffMessage["file"]>;
  kind: string;
  mine: boolean;
  pending: boolean;
  fullRow: boolean;
  /** Rasm/video pufak chetigacha (Telegram'dagidek) — balandroq, burchagi pufakka mos. */
  framed?: boolean;
}) {
  // Pufak ichidagi rasm/video chetigacha boradi — burchakni pufakning o'zi kesadi (`overflow-hidden`).
  const corner = framed ? "rounded-none" : "rounded-lg";
  const mediaHeight = framed ? "max-h-96" : "max-h-72";
  if (kind === "image") {
    const picture = (
      // eslint-disable-next-line @next/next/no-img-element -- statik eksport: next/image optimizatsiyasi yo'q
      <img
        src={pending ? file.url : (file.thumbnailUrl ?? file.url)}
        alt={file.name ?? "Rasm"}
        width={file.width ?? undefined}
        height={file.height ?? undefined}
        loading="lazy"
        decoding="async"
        className={cn("block w-full object-cover", mediaHeight, pending && "opacity-80")}
      />
    );
    if (pending) return <div className={cn("relative basis-full overflow-hidden", corner)}>{picture}</div>;
    return (
      <a
        href={file.url}
        target="_blank"
        rel="noreferrer"
        aria-label="Rasmni ochish"
        title="Rasmni ochish"
        className={cn(
          "focus-visible:ring-brand relative block w-full basis-full overflow-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:outline-none",
          corner,
        )}
      >
        {picture}
      </a>
    );
  }

  if (kind === "video") {
    return (
      <video
        src={file.url}
        poster={pending ? undefined : (file.thumbnailUrl ?? undefined)}
        controls={!pending}
        muted={pending}
        playsInline
        preload="metadata"
        className={cn("block w-full basis-full bg-black", mediaHeight, corner, pending && "opacity-80")}
      />
    );
  }

  if (kind === "audio") {
    // 205 A3: server to'lqini bo'lsa — o'sha ustunlar, hali yo'q bo'lsa — barqaror shakl (logistdagi pleyer).
    return (
      <div className="basis-full">
        <VoicePlayer
          src={file.url}
          durationSeconds={file.duration}
          waveform={file.waveform}
          mine={mine}
          disabled={pending}
        />
      </div>
    );
  }

  const body = (
    <>
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          mine ? "bg-brand-ink/14" : "bg-brand-soft text-brand",
        )}
      >
        <FileText className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-semibold" data-no-translit>
          {file.name ?? "Fayl"}
        </span>
        {file.size ? (
          <span className={cn("tabular font-mono text-meta", mine ? "text-brand-ink/80" : "text-ink-muted")}>
            {formatSize(file.size)}
          </span>
        ) : null}
      </span>
    </>
  );
  const rowClass = cn("flex min-w-0 items-center gap-3 rounded-lg", fullRow && "basis-full");
  if (pending) return <div className={rowClass}>{body}</div>;
  return (
    <a
      href={file.url}
      target="_blank"
      rel="noreferrer"
      download={file.name ?? undefined}
      className={cn(rowClass, "focus-visible:ring-brand/45 outline-none hover:underline focus-visible:ring-2")}
    >
      {body}
    </a>
  );
}

function FailedActions({
  message,
  onRetry,
  onDiscard,
}: {
  message: StaffMessage;
  onRetry: (message: StaffMessage) => void;
  onDiscard: (message: StaffMessage) => void;
}) {
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 px-1 text-fine">
      <span className="text-danger min-w-0 truncate" title={message.outbox?.error ?? undefined}>
        {message.outbox?.error || "Yuborilmadi"}
      </span>
      <button
        type="button"
        onClick={() => onRetry(message)}
        className="text-brand inline-flex items-center gap-1 font-semibold hover:underline"
      >
        <RotateCw className="size-3" />
        Qayta yuborish
      </button>
      <button
        type="button"
        onClick={() => onDiscard(message)}
        className="text-ink-muted hover:text-ink inline-flex items-center gap-1 hover:underline"
      >
        <Trash2 className="size-3" />
        O&apos;chirish
      </button>
    </div>
  );
}

/** Nusxa — menyu bandi va «Ctrl+C» (menyu ochiq turganda). */
function copyText(text: string) {
  void navigator.clipboard
    ?.writeText(text)
    .then(() => toast.success("Nusxa olindi"))
    .catch(() => toast.error("Nusxalab bo'lmadi"));
}

/**
 * Tezkor panel, «…» va o'ng tugma menyusi uchun bitta model (`messageMenu`):
 * reaksiya — xonada bo'lsa; yo'naltirish — faqat lichkada; tahrir va o'chirish —
 * server huquqi bo'yicha (§16b). Oyna ochadigan amallar (yo'naltirish,
 * o'chirish tasdig'i) menyu yopilgach bajariladi.
 */
function bubbleMenuModel(message: StaffMessage, actions: BubbleActions): ChatMenuModel {
  return {
    menu: messageMenu(message, {
      reactions: Boolean(actions.onReact),
      forward: Boolean(actions.onForward),
      editAnytime: actions.editAnytime,
    }),
    mine: message.isMine,
    current: myReaction(message.reactions),
    onReact: (kind) => actions.onReact?.(message, kind),
    handlers: {
      reply: () => actions.onReply(message),
      copy: () => copyText(message.text),
      forward: () => actions.onForward?.(message),
      edit: () => actions.onEdit(message),
      delete: () => actions.onDelete(message),
    },
  };
}
