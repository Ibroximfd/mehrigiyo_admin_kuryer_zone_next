"use client";

import {
  Check,
  CheckCheck,
  Clock,
  Copy,
  FileText,
  Forward,
  MoreHorizontal,
  Pencil,
  Receipt,
  Reply,
  RotateCw,
  Trash2,
} from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { LinkifiedText } from "@/components/kit/linkified-text";
import { StatusPill } from "@/components/kit/status-pill";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { shortOrderNumber } from "@/features/chief/order-view";
import { orderStatusInfo } from "@/features/orders/types";
import { avatarHueOf } from "@/lib/avatar-hue";
import { formatClock, formatSom, parseDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { kindLabel } from "../display";
import { formatSize } from "../error-hints";
import { myReaction, REACTIONS } from "../reactions";
import type { ReactionKind } from "../reactions";
import { canDeleteStaffMessage, canEditStaffMessage, isLocalStaffMessage, staffRoleLabel } from "../types";
import type { StaffMessage, StaffMessageOrder, StaffOrderRef } from "../types";
import { MessageReactions, REACTION_LABELS, REACTION_TONE, ReactionIcon } from "./message-reactions";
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
};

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
 * Amallar (javob, tahrir, nusxa, yo'naltirish, o'chirish) — «⋯» menyusida.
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

  if (message.kind === "system") return <SystemLine message={message} />;

  const mine = message.isMine;
  const local = isLocalStaffMessage(message);
  const sender = message.sender;
  const personId = sender?.userId ?? null;
  const hue = avatarHueOf(personId, sender?.fullName ?? "");
  const withSender = !mine && showSender;
  const order = message.order && !message.isDeleted ? message.order : null;
  const role = senderRoleLabel(message);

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

      <div className={cn("relative flex max-w-4/5 min-w-0 flex-col gap-1", mine ? "items-end" : "items-start")}>
        {message.isDeleted ? (
          <p
            className={cn(
              "border-line text-ink-faint rounded-2xl border border-dashed px-3.5 py-2.5 text-body italic",
              mine ? "rounded-br-sm" : "rounded-bl-sm",
              menuOpen && "ring-brand ring-1",
            )}
          >
            Bu xabar o&apos;chirildi
          </p>
        ) : (
          <div
            className={cn(
              "flex max-w-full flex-col gap-1.5 rounded-2xl px-3.5 py-2.5 text-body",
              mine ? "bg-brand text-brand-ink rounded-br-sm" : "bg-subtle text-ink ring-line rounded-bl-sm ring-1",
              menuOpen && "ring-brand ring-1",
              message.failed && "ring-danger ring-2",
              message.pending && "opacity-90",
              highlighted && "ring-brand ring-2",
            )}
          >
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

            <div className="flex flex-wrap items-end gap-x-3 gap-y-1.5">
              {message.file ? (
                <Attachment file={message.file} kind={message.kind} mine={mine} pending={Boolean(message.pending)} fullRow={Boolean(message.text)} />
              ) : null}
              {message.text ? (
                <p className="min-w-0 leading-relaxed whitespace-pre-wrap" data-no-translit>
                  <LinkifiedText text={message.text} linkClassName={mine ? "text-link-on-brand" : "text-link"} />
                </p>
              ) : null}
              <MessageMeta message={message} mine={mine} className="ml-auto" />
            </div>

            {message.reactions.length > 0 ? (
              <MessageReactions
                reactions={message.reactions}
                mine={mine}
                onToggle={actions.onReact && !local ? (kind) => actions.onReact?.(message, kind) : undefined}
              />
            ) : null}
          </div>
        )}

        {message.failed ? <FailedActions message={message} onRetry={actions.onRetry} onDiscard={actions.onDiscard} /> : null}

        {local || message.isDeleted ? null : (
          <MessageMenu
            message={message}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            actions={actions}
            className={mine ? "absolute -top-3 left-1" : "absolute -top-3 right-1"}
          />
        )}
      </div>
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

/** Vaqt qatori: «o'zgartirilgan», vaqt, o'z xabarida soat / ✓ / ✓✓. */
function MessageMeta({ message, mine, className }: { message: StaffMessage; mine: boolean; className?: string }) {
  const created = parseDate(message.createdAt);
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 text-meta leading-5",
        mine ? "text-brand-ink/80" : "text-ink-faint",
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
}: {
  file: NonNullable<StaffMessage["file"]>;
  kind: string;
  mine: boolean;
  pending: boolean;
  fullRow: boolean;
}) {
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
        className={cn("max-h-72 w-full object-cover", pending && "opacity-80")}
      />
    );
    if (pending) return <div className="relative basis-full overflow-hidden rounded-lg">{picture}</div>;
    return (
      <a
        href={file.url}
        target="_blank"
        rel="noreferrer"
        aria-label="Rasmni ochish"
        title="Rasmni ochish"
        className="focus-visible:ring-brand relative block basis-full overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:outline-none"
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
        className={cn("max-h-72 w-full basis-full rounded-lg bg-black", pending && "opacity-80")}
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

/** «⋯» — kursor ustida chiqadi; sensorli ekranda doim ko'rinadi. */
function MessageMenu({
  message,
  open,
  onOpenChange,
  actions,
  className,
}: {
  message: StaffMessage;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: BubbleActions;
  className?: string;
}) {
  const canEdit = canEditStaffMessage(message);
  const canDelete = canDeleteStaffMessage(message);
  const copyable = message.text.trim().length > 0;
  const current = myReaction(message.reactions);

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Xabar amallari"
          title="Xabar amallari"
          className={cn(
            "border-line bg-surface text-ink-muted hover:text-ink focus-visible:ring-brand/40 flex size-7 items-center justify-center rounded-full border shadow-sm outline-none transition-opacity focus-visible:ring-2",
            open ? "opacity-100" : "opacity-0 group-hover/message:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100",
            className,
          )}
        >
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={message.isMine ? "end" : "start"} className="min-w-44">
        {actions.onReact ? (
          <DropdownMenuGroup aria-label="Reaksiyalar" className="border-line mb-1 flex justify-between gap-0.5 border-b px-1 pt-0.5 pb-1.5">
            {REACTIONS.map((kind) => {
              const tone = REACTION_TONE[kind];
              const selected = current === kind;
              return (
                <DropdownMenuItem
                  key={kind}
                  role="menuitemcheckbox"
                  aria-checked={selected}
                  aria-label={REACTION_LABELS[kind]}
                  title={REACTION_LABELS[kind]}
                  onSelect={() => actions.onReact?.(message, kind)}
                  className={cn(
                    "size-9 justify-center rounded-full p-0",
                    selected ? cn(tone.soft, tone.focusSoft) : "focus:bg-subtle",
                  )}
                >
                  <ReactionIcon kind={kind} className={cn("size-5", tone.stroke)} />
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>
        ) : null}
        <DropdownMenuItem onSelect={() => actions.onReply(message)}>
          <Reply />
          Javob berish
        </DropdownMenuItem>
        {canEdit ? (
          <DropdownMenuItem onSelect={() => actions.onEdit(message)}>
            <Pencil />
            Tahrirlash
          </DropdownMenuItem>
        ) : null}
        {copyable ? (
          <DropdownMenuItem
            onSelect={() => {
              void navigator.clipboard
                ?.writeText(message.text)
                .then(() => toast.success("Nusxa olindi"))
                .catch(() => toast.error("Nusxalab bo'lmadi"));
            }}
          >
            <Copy />
            Nusxalash
          </DropdownMenuItem>
        ) : null}
        {actions.onForward ? (
          <DropdownMenuItem onSelect={() => actions.onForward?.(message)}>
            <Forward />
            Yo&apos;naltirish
          </DropdownMenuItem>
        ) : null}
        {canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => actions.onDelete(message)}>
              <Trash2 />
              O&apos;chirish
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
