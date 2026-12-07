"use client";

import { FileUp } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { DragEvent } from "react";

import type { ChatPeer } from "../chief-chat";
import { draftChannel } from "../direct-draft";
import type { DirectTarget } from "../direct-draft";
import type { StaffMessage, StaffOrderRef } from "../types";
import { moveComposerText, useDirectDraft } from "../use-direct-draft";
import type { DraftOpened } from "../use-direct-draft";
import { ChatComposer } from "./chat-composer";
import { ChatRoomHeader, OrderContextBar } from "./chat-room";
import { MessageBubble } from "./message-bubble";
import type { BubbleActions } from "./message-bubble";

const noop = () => undefined;

/**
 * Lichkasi hali yo'q logist bilan «qoralama» xona (205 A1.3): ochilganda
 * serverda hech narsa yaratilmaydi. Birinchi xabar (matn, ovoz, fayl yoki
 * zakaz kartasi) kanalni o'zi bilan ochadi; navbat tugagach chaqiruvchi
 * haqiqiy xonaga o'tadi. Ko'rinish oddiy xona bilan bir xil.
 * Logist saytidagi `DraftDirectRoom` bilan bir xil.
 */
export function DraftChatRoom({
  target,
  peer,
  contextOrder,
  onContextConsumed,
  onStarted,
  onBack,
  onOpened,
  onOpenOrder,
}: {
  target: DirectTarget;
  /** `peers/` dagi suhbatdosh; topilmasa — `null`, sarlavha «Logist». */
  peer: ChatPeer | null;
  /** Zakaz oynasidan kelingan — karta birinchi xabarga biriktiriladi. */
  contextOrder: StaffOrderRef | null;
  onContextConsumed: () => void;
  /** Birinchi xabar navbatga tushdi — chaqiruvchi xonani shu paytdan almashtirmaydi. */
  onStarted: () => void;
  onBack: () => void;
  onOpened: (opened: DraftOpened, context: { mounted: boolean }) => void;
  onOpenOrder: (orderId: string) => void;
}) {
  const channel = useMemo(() => draftChannel(target, peer), [target, peer]);
  const draft = useDirectDraft({
    target,
    draftId: channel.id,
    onOpened: (opened, context) => {
      // Navbat ketayotganda maydonga yozilgan matn haqiqiy xonaga o'tadi — yo'qolmaydi.
      moveComposerText(channel.id, opened.channel.id);
      onOpened(opened, context);
    },
  });
  const [attachOn, setAttachOn] = useState(true);
  /** Bir zumda bir necha fayl — karta faqat BIRINCHI xabarga. */
  const contextUsed = useRef(false);
  const [dropping, setDropping] = useState(false);

  const send = (input: { text: string; file?: File | null; duration?: number | null }) => {
    const withCard = contextOrder !== null && !contextUsed.current;
    // Fayl qabul qilinmasa (hajm, tur) karta keyingi xabarga qoladi.
    if (!draft.enqueue({ ...input, order: withCard && attachOn ? contextOrder : null })) return;
    if (withCard) {
      contextUsed.current = true;
      onContextConsumed();
    }
    onStarted();
  };

  const sendFiles = (files: File[]) => {
    for (const file of files) send({ text: "", file });
  };

  const actions: BubbleActions = {
    onReply: noop,
    onEdit: noop,
    onDelete: noop,
    onRetry: draft.retry,
    onDiscard: draft.discard,
    onJumpToReply: noop,
    onOpenOrder,
  };

  const title = peer?.fullName || channel.peer?.fullName || "Logist";
  const isFileDrag = (event: DragEvent) => event.dataTransfer.types.includes("Files");

  return (
    <div
      className="relative flex h-full min-w-0 flex-col"
      onDragOver={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        if (!dropping) setDropping(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        setDropping(false);
        sendFiles(Array.from(event.dataTransfer.files));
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

      <ChatRoomHeader channel={channel} title={title} presence={peer?.presence ?? null} onBack={onBack} />

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4">
        {draft.items.length === 0 ? (
          <p className="text-ink-faint py-12 text-center text-body">Hali xabar yo&apos;q — birinchi bo&apos;lib yozing.</p>
        ) : (
          <div className="space-y-1.5">
            {draft.items.map((message: StaffMessage) => (
              <div key={message.id}>
                <MessageBubble message={message} showSender={false} actions={actions} highlighted={false} />
              </div>
            ))}
          </div>
        )}
      </div>

      {contextOrder ? (
        <OrderContextBar order={contextOrder} attached={attachOn} onToggle={() => setAttachOn((value) => !value)} />
      ) : null}
      <ChatComposer
        channelId={channel.id}
        replyTo={null}
        editing={null}
        isSaving={false}
        onCancelReply={noop}
        onCancelEdit={noop}
        onSubmit={(text) => send({ text })}
        onFiles={sendFiles}
        onVoice={(file, seconds) => send({ text: "", file, duration: seconds })}
        onEditSave={noop}
      />
    </div>
  );
}
