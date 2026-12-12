"use client";

import { ArrowLeft, FileUp, Link2, LoaderCircle, Receipt, RefreshCw, Unlink, UsersRound } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DragEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { LinkActionsProvider } from "@/components/kit/linkified-text";
import { ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { shortOrderNumber } from "@/features/chief/order-view";
import { isEndpointMissing } from "@/lib/api-availability";
import { cn } from "@/lib/utils";

import { hasChatFeature } from "../chat-features";
import { presenceLabel } from "../chief-chat";
import type { ChatPeer, PeerPresence } from "../chief-chat";
import { groupByDay } from "../display";
import { staffChatErrorMessage, writeBlockText } from "../error-hints";
import { isTeamChannel } from "../types";
import type { StaffChannel, StaffMessage, StaffOrderRef } from "../types";
import { useChatFeatures } from "../use-chat-features";
import { useChatRoom } from "../use-chat-room";
import { useToggleReaction } from "../use-reactions";
import { useChatLookup } from "./chat-lookup";
import { ChatComposer } from "./chat-composer";
import { ForwardDialog } from "./forward-dialog";
import { MessageBubble } from "./message-bubble";
import type { BubbleActions } from "./message-bubble";
import { PresenceText, WithOnlineDot } from "./peer-presence";

/** Pastdan shuncha masofada bo'lsa — yangi xabar kelganda lenta pastga yopishadi. */
const STICK_PX = 80;

/** Javob berilgan xabarga o'tilganda ajratib turish vaqti. */
const HIGHLIGHT_MS = 1600;

/**
 * Bitta lichka (logist saytidagi xona bilan bir xil ko'rinish): sarlavha —
 * suhbatdosh rasmi, ismi, «Logist · filial»; lenta kunlar bo'yicha; pastda
 * yozish maydoni yoki yozish yopiq sababi (185 §3.1). «Logistga yozish» bilan
 * kelgan zakaz kartasi keyingi xabarga biriktiriladi (o'chirib qo'yish mumkin).
 * Kuryerlar guruhi (228) ham shu xona: sarlavhada guruh nomi va `headerActions`.
 */
export function ChatRoom({
  channel,
  peers,
  peerInactive,
  contextOrder,
  onContextConsumed,
  onBack,
  onOpenOrder,
  headerActions = null,
}: {
  channel: StaffChannel;
  peers: readonly ChatPeer[];
  peerInactive: boolean;
  contextOrder: StaffOrderRef | null;
  onContextConsumed: () => void;
  onBack: () => void;
  onOpenOrder: (orderId: string) => void;
  /** Sarlavhadagi qo'shimcha tugmalar (guruhda — ovoz va a'zolar). */
  headerActions?: React.ReactNode;
}) {
  const room = useChatRoom(channel.id);
  const { messages, timeline } = room;
  const lookup = useChatLookup({ enabled: true, onOpenOrder });

  const [replyTo, setReplyTo] = useState<StaffMessage | null>(null);
  const [editing, setEditing] = useState<StaffMessage | null>(null);
  const [deleting, setDeleting] = useState<StaffMessage | null>(null);
  const [forwarding, setForwarding] = useState<StaffMessage | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [attachOn, setAttachOn] = useState(true);
  /** Fayl xona ustiga sudralmoqda — Telegram'dagidek tashlab yuborish. */
  const [dropping, setDropping] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const olderAnchor = useRef<{ height: number; top: number } | null>(null);

  const days = useMemo(() => groupByDay(timeline), [timeline]);
  const writeBlock = writeBlockText(channel, peerInactive);
  const isTeam = isTeamChannel(channel);
  const title = channel.peer?.fullName || channel.title || (isTeam ? "Kuryerlar" : "Logist");
  // Onlayn holat `peers/` keshidan (205 A4) — soket uni jonli yangilaydi.
  const presence =
    peers.find((peer) => peer.kind === channel.peer?.kind && peer.peerId === channel.peer?.id)?.presence ?? null;

  // Yangi xabar — pastga; eskiroqlar yuklangan bo'lsa — o'qilayotgan joy qimirlamaydi.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const anchor = olderAnchor.current;
    if (anchor) {
      olderAnchor.current = null;
      node.scrollTop = node.scrollHeight - anchor.height + anchor.top;
      return;
    }
    if (stick.current) node.scrollTop = node.scrollHeight;
  }, [days]);

  const loadOlder = () => {
    const node = scrollRef.current;
    if (node) olderAnchor.current = { height: node.scrollHeight, top: node.scrollTop };
    void messages.fetchNextPage();
  };

  const jumpTo = (messageId: number) => {
    const node = scrollRef.current?.querySelector(`[data-message-id="${messageId}"]`);
    if (!node) {
      toast.info(messages.hasNextPage ? "Xabar eskiroq — «Eskiroq xabarlar» ni bosing" : "Xabar topilmadi");
      return;
    }
    stick.current = false;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlighted(messageId);
    window.setTimeout(() => setHighlighted((current) => (current === messageId ? null : current)), HIGHLIGHT_MS);
  };

  /** Birinchi xabarga zakaz kartasi (yoqilgan bo'lsa); keyin havola konteksti tozalanadi. */
  const takeOrder = (): StaffOrderRef | null => {
    if (!contextOrder) return null;
    onContextConsumed();
    return attachOn ? contextOrder : null;
  };

  const send = (text: string) => {
    stick.current = true;
    room.enqueue({ text, replyTo, order: takeOrder() });
    setReplyTo(null);
  };

  const sendFiles = (files: File[]) => {
    if (files.length === 0) return;
    stick.current = true;
    let order = takeOrder();
    files.forEach((file, index) => {
      // Javob va zakaz kartasi — faqat birinchi faylga.
      room.enqueue({ text: "", file, replyTo: index === 0 ? replyTo : null, order });
      order = null;
    });
    setReplyTo(null);
  };

  const sendVoice = (file: File, seconds: number) => {
    stick.current = true;
    room.enqueue({ text: "", file, duration: seconds, replyTo, order: takeOrder() });
    setReplyTo(null);
  };

  const react = useToggleReaction();
  const editAnytime = hasChatFeature(useChatFeatures(), "edit_anytime");

  const actions: BubbleActions = {
    onReply: (message) => {
      setEditing(null);
      setReplyTo(message);
    },
    onEdit: (message) => {
      setReplyTo(null);
      setEditing(message);
    },
    onDelete: setDeleting,
    // Yo'naltirish — faqat logist lichkalari orasida (185 §3.7a).
    onForward: isTeam ? undefined : setForwarding,
    onReact: react,
    onRetry: room.retry,
    onDiscard: room.discard,
    onJumpToReply: jumpTo,
    onOpenOrder,
    editAnytime,
  };

  const acceptsDrop = !writeBlock && !editing;
  const isFileDrag = (event: DragEvent) => event.dataTransfer.types.includes("Files");

  return (
    <div
      className="relative flex h-full min-w-0 flex-col"
      onDragOver={(event) => {
        if (!isFileDrag(event)) return;
        // Fayl doim ushlanadi: qabul qilinmasa ham brauzer uni ochib, yozilgan matn yo'qolmasin.
        event.preventDefault();
        event.dataTransfer.dropEffect = acceptsDrop ? "copy" : "none";
        if (acceptsDrop && !dropping) setDropping(true);
      }}
      onDragLeave={(event) => {
        // Ichki element ustiga o'tish ham «leave» beradi — faqat xonadan chiqqanda.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        setDropping(false);
        if (acceptsDrop) sendFiles(Array.from(event.dataTransfer.files));
      }}
    >
      {dropping ? (
        <div
          aria-hidden
          className="bg-surface/85 pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand backdrop-blur-sm"
        >
          <FileUp className="text-brand size-8" />
          <p className="text-ink text-body font-semibold">Faylni shu yerga tashlang</p>
          <p className="text-ink-faint text-meta">Rasm, hujjat yoki ovoz — darhol yuboriladi</p>
        </div>
      ) : null}
      <ChatRoomHeader channel={channel} title={title} presence={presence} onBack={onBack}>
        {headerActions}
        <button
          type="button"
          aria-label="Xabarlarni yangilash"
          title="Xabarlarni yangilash"
          disabled={messages.isRefetching}
          onClick={() => void messages.refetch()}
          className="text-ink-muted hover:bg-subtle hover:text-ink focus-visible:ring-brand/40 shrink-0 rounded-lg p-2 outline-none transition-colors focus-visible:ring-2 disabled:opacity-60"
        >
          <RefreshCw className={cn("size-4", messages.isRefetching && "animate-spin")} />
        </button>
      </ChatRoomHeader>

      <div
        ref={scrollRef}
        onScroll={(event) => {
          const node = event.currentTarget;
          stick.current = node.scrollHeight - node.scrollTop - node.clientHeight < STICK_PX;
        }}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4"
      >
        <LinkActionsProvider value={lookup.actions}>
          <div className="space-y-3">
            {messages.isPending ? (
              <div className="space-y-3" aria-hidden>
                {[0, 1, 2, 3].map((index) => (
                  <Skeleton key={index} className={cn("h-12 rounded-2xl", index % 2 === 0 ? "w-3/5" : "ml-auto w-2/5")} />
                ))}
              </div>
            ) : messages.isError && timeline.length === 0 ? (
              <ErrorView
                message={
                  isEndpointMissing(messages.error)
                    ? "Chat bu serverda hali ishga tushmagan"
                    : staffChatErrorMessage(messages.error, "Xabarlarni yuklashda xatolik")
                }
                onRetry={() => void messages.refetch()}
              />
            ) : null}

            {messages.hasNextPage ? (
              <div className="flex justify-center">
                <Button variant="outline" size="sm" disabled={messages.isFetchingNextPage} onClick={loadOlder}>
                  {messages.isFetchingNextPage ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
                  Eskiroq xabarlar
                </Button>
              </div>
            ) : null}

            {days.map((day) => (
              <div key={day.key} className="space-y-1.5">
                <div className="sticky top-1 z-1 flex justify-center py-1">
                  <span className="border-line bg-surface/70 text-ink-muted rounded-full border px-2.5 py-0.5 text-fine font-medium backdrop-blur-sm">
                    {day.label}
                  </span>
                </div>
                {day.rows.map(({ message, showSender }) => (
                  <div key={message.id} className={showSender ? "pt-1.5" : undefined}>
                    <MessageBubble
                      message={message}
                      showSender={showSender}
                      actions={actions}
                      highlighted={highlighted === message.id}
                    />
                  </div>
                ))}
              </div>
            ))}

            {!messages.isPending && !messages.isError && timeline.length === 0 ? (
              <p className="text-ink-faint py-12 text-center text-body">Hali xabar yo&apos;q — birinchi bo&apos;lib yozing.</p>
            ) : null}
          </div>
        </LinkActionsProvider>
      </div>

      {writeBlock ? (
        <p role="status" className="border-line bg-subtle text-ink-muted shrink-0 border-t px-4 py-3 text-center text-body">
          {writeBlock}
        </p>
      ) : (
        <>
          {contextOrder ? (
            <OrderContextBar order={contextOrder} attached={attachOn} onToggle={() => setAttachOn((value) => !value)} />
          ) : null}
          <ChatComposer
            channelId={channel.id}
            replyTo={replyTo}
            editing={editing}
            isSaving={room.edit.isPending}
            onCancelReply={() => setReplyTo(null)}
            onCancelEdit={() => setEditing(null)}
            onSubmit={send}
            onFiles={sendFiles}
            onVoice={sendVoice}
            onEditSave={(text) => {
              if (!editing) return;
              room.edit.mutate({ id: editing.id, text }, { onSuccess: () => setEditing(null) });
            }}
          />
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Xabar o'chirilsinmi?"
        description="Xabar suhbatdan yo'qolmaydi — o'rnida «xabar o'chirildi» yozuvi qoladi."
        confirmLabel="O'chirish"
        isPending={room.remove.isPending}
        onConfirm={() => {
          if (deleting) room.remove.mutate(deleting, { onSettled: () => setDeleting(null) });
        }}
      />
      <ForwardDialog message={forwarding} peers={peers} onClose={() => setForwarding(null)} />
      {lookup.dialog}
    </div>
  );
}

/**
 * Xona sarlavhasi: suhbatdosh rasmi (onlayn nuqtasi bilan), ismi va «Logist ·
 * filial · Onlayn» (205 A4; holat noma'lum — faqat rol va filial). Qoralama
 * xona (205 A1.3) ham shu sarlavhani ishlatadi. Guruhda — belgi va «Guruh chati».
 */
export function ChatRoomHeader({
  channel,
  title,
  presence,
  onBack,
  children,
}: {
  channel: StaffChannel;
  title: string;
  presence: PeerPresence | null;
  onBack: () => void;
  /** O'ng tomondagi amallar. */
  children?: React.ReactNode;
}) {
  return (
    <header className="border-line bg-surface flex shrink-0 items-center gap-3 border-b px-3 py-3 sm:px-5">
      <button
        type="button"
        onClick={onBack}
        aria-label="Yopish"
        className="text-ink-muted hover:bg-subtle hover:text-ink focus-visible:ring-brand/40 rounded-lg p-2 outline-none transition-colors focus-visible:ring-2 md:hidden"
      >
        <ArrowLeft className="size-5" />
      </button>
      {isTeamChannel(channel) ? (
        <span aria-hidden className="bg-brand-soft text-brand flex size-11 shrink-0 items-center justify-center rounded-full">
          <UsersRound className="size-5" />
        </span>
      ) : (
        <WithOnlineDot online={presence?.online ?? false}>
          <InitialsAvatar name={title} personId={channel.peer?.id ?? null} src={channel.peer?.avatarUrl} size="lg" />
        </WithOnlineDot>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* Guruh nomi — tizim matni (tarjima qilinadi), odam ismi — yo'q. */}
        <h2 className="text-ink text-lg2 truncate font-bold" data-no-translit={isTeamChannel(channel) ? undefined : true}>
          {title}
        </h2>
        <span className="text-ink-muted truncate text-dense">
          <span>{isTeamChannel(channel) ? "Guruh chati" : channel.peer?.roleLabel || "Logist"}</span>
          {channel.peer?.filial?.name ? (
            <>
              {" · "}
              <span data-no-translit>{channel.peer.filial.name}</span>
            </>
          ) : null}
          {presenceLabel(presence) ? (
            <>
              {" · "}
              <PresenceText presence={presence} />
            </>
          ) : null}
        </span>
      </div>
      {children}
    </header>
  );
}

/** «Logistga yozish» bilan kelgan zakaz — karta faqat keyingi xabarga (logistdagi kabi). */
export function OrderContextBar({
  order,
  attached,
  onToggle,
}: {
  order: StaffOrderRef;
  attached: boolean;
  onToggle: () => void;
}) {
  const number = order.orderNumber ? shortOrderNumber(order.orderNumber) : "";
  return (
    <div className="border-line bg-subtle/60 flex shrink-0 items-center gap-2 border-t px-3 py-1.5 text-meta sm:px-4">
      <Receipt className={cn("size-3.5 shrink-0", attached ? "text-brand" : "text-ink-faint")} aria-hidden />
      <span className={cn("min-w-0 flex-1 truncate", attached ? "text-ink" : "text-ink-muted")}>
        {attached ? (
          <>
            {"Xabarga zakaz kartasi biriktiriladi: "}
            <span className="tabular font-semibold" title={order.orderNumber || undefined} data-no-translit>
              {number ? `#${number}` : "zakaz"}
            </span>
          </>
        ) : (
          "Zakaz kartasi biriktirilmaydi"
        )}
      </span>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={attached}
        className="text-ink-muted hover:text-ink hover:bg-subtle inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-fine font-medium transition-colors"
      >
        {attached ? <Unlink className="size-3.5" aria-hidden /> : <Link2 className="size-3.5" aria-hidden />}
        {attached ? "Kartasiz yozish" : "Kartani biriktirish"}
      </button>
    </div>
  );
}
