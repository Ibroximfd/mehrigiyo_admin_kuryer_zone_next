"use client";

import { LoaderCircle, Mic, Paperclip, Pencil, SendHorizontal, Trash2, X } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Ref } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { cn } from "@/lib/utils";

import { formatDuration, kindLabel } from "../display";
import { insertAtCaret } from "../emoji";
import { TEXT_TOO_LONG_TEXT } from "../error-hints";
import { sendChatCommand } from "../live";
import { pastedFiles } from "../media-batch";
import type { OutgoingFile } from "../media-batch";
import { isStaffTextTooLong, STAFF_TEXT_LIMIT } from "../types";
import type { StaffMessage } from "../types";
import { peekComposerText, rememberComposerText } from "../use-direct-draft";
import { useMediaBatch } from "../use-media-batch";
import { EmojiPicker } from "./emoji-picker";
import { MediaSendDialog } from "./media-send-dialog";

/** Xona uchun tutqich: ustiga tashlangan fayllar yuborish oynasiga qo'shiladi. */
export type ComposerHandle = { attach: (files: readonly File[]) => void };

/** «Yozmoqda» belgisi shu oraliqdan tez-tez yuborilmaydi. */
const TYPING_EVERY_MS = 3000;

/** Chegaraga shuncha qolganda belgilar sanog'i chiqadi. */
const COUNTER_FROM = STAFF_TEXT_LIMIT - 300;

/**
 * Yozish maydoni — logist saytidagi bilan bir xil: Enter — yuborish,
 * Shift+Enter — yangi qator, emoji, javob va tahrir qatori. Tahrirda fayl
 * ostidagi izoh bo'shatilishi mumkin. Matn chegarasi 4096 (185 §3.7).
 *
 * Fayllar Telegram'dagidek (egasi, 2026-12-12): qisqich, sudrab tashlash yoki
 * Ctrl+V — avval oyna (ko'rish, olib tashlash, izoh), keyin har biri alohida
 * xabar bo'lib ketma-ket ketadi (`MediaSendDialog`).
 *
 * Ovozli xabar (egasi, 2026-12-06 — Telegram'dagidek): maydon bo'sh bo'lsa
 * yuborish tugmasi o'rnida mikrofon; yozilayotganda — bekor qilish, vaqt va
 * yuborish. Ovoz oddiy audio fayl bo'lib davomiyligi bilan ketadi (audio ≤ 15 MB).
 */
export function ChatComposer({
  channelId,
  replyTo,
  editing,
  isSaving,
  onCancelReply,
  onCancelEdit,
  onSubmit,
  onFiles,
  onVoice,
  onEditSave,
  ref,
}: {
  channelId: number;
  replyTo: StaffMessage | null;
  editing: StaffMessage | null;
  isSaving: boolean;
  onCancelReply: () => void;
  onCancelEdit: () => void;
  onSubmit: (text: string) => void;
  /** Fayllar (tanlangan tartibda) va izoh — izoh oxirgisiga tushadi (`planBatchSend`). */
  onFiles: (items: readonly OutgoingFile[], caption: string) => void;
  /** Yozib olingan ovoz — davomiyligi soniyada. */
  onVoice: (file: File, seconds: number) => void;
  onEditSave: (text: string) => void;
  /** Xona ustiga sudrab tashlangan fayllar shu tutqich orqali oynaga tushadi (`ChatDropZone`). */
  ref?: Ref<ComposerHandle>;
}) {
  // Qoralama xonadan o'tilgan bo'lsa — o'sha yerda yozilib turgan matn (205 A1.3).
  const [draft, setDraft] = useState(() => peekComposerText(channelId));
  // Tahrir boshlandi yoki tugadi — maydon shu xabar matni bilan to'ladi / bo'shaydi.
  const [editingId, setEditingId] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingAt = useRef(0);
  const recorder = useVoiceRecorder();
  /** Ovozni to'xtatish bir marta — tez ikki bosish ikki xabar yubormasin. */
  const [stoppingVoice, setStoppingVoice] = useState(false);

  const currentEditId = editing?.id ?? null;
  if (currentEditId !== editingId) {
    setEditingId(currentEditId);
    setDraft(editing ? editing.text : "");
  }

  const captionEdit = editing !== null && editing.file !== null;

  /*
   * Qoralama xona (manfiy id): yozilayotgan matn eslab turiladi — kanal ochilib
   * haqiqiy xonaga o'tilganda o'sha maydonga ko'chadi. Haqiqiy xonada ko'chgan
   * matn maydonga tushgach unutiladi (keyingi ochilishda eski matn qaytmasin).
   */
  useEffect(() => {
    rememberComposerText(channelId, channelId < 0 ? draft : "");
  }, [channelId, draft]);

  const stopTyping = () => {
    if (typingAt.current === 0) return;
    typingAt.current = 0;
    sendChatCommand({ action: "typing", channel_id: channelId, is_typing: false });
  };

  const pingTyping = () => {
    // Qoralama xona (manfiy id, 205 A1.3) — kanal hali yo'q, «yozmoqda» yuborilmaydi.
    if (channelId <= 0) return;
    const now = Date.now();
    if (now - typingAt.current < TYPING_EVERY_MS) return;
    typingAt.current = now;
    sendChatCommand({ action: "typing", channel_id: channelId, is_typing: true });
  };

  const submit = () => {
    const text = draft.trim();
    if ((!text && !captionEdit) || isSaving) return;
    if (isStaffTextTooLong(text)) {
      toast.error(TEXT_TOO_LONG_TEXT);
      return;
    }
    stopTyping();
    if (editing) {
      if (text !== editing.text.trim()) onEditSave(text);
      else onCancelEdit();
      return;
    }
    onSubmit(text);
    setDraft("");
    textareaRef.current?.focus();
  };

  const startVoice = () => {
    void recorder.start().catch(() => toast.error("Mikrofonga ruxsat berilmadi — brauzer sozlamalarida ruxsat bering"));
  };

  const sendVoice = async () => {
    if (stoppingVoice) return;
    setStoppingVoice(true);
    try {
      const seconds = recorder.seconds;
      const file = await recorder.stop();
      if (file) onVoice(file, seconds);
    } finally {
      setStoppingVoice(false);
    }
  };

  // ── Fayllar to'plami (Telegram'dagidek oyna) ──────────────────────────
  const batch = useMediaBatch();
  const [caption, setCaption] = useState("");

  /** Tahrirda fayl biriktirilmaydi: PATCH faqat matnni o'zgartiradi. */
  const attach = (files: readonly File[]) => {
    if (editing || files.length === 0) return;
    stopTyping();
    batch.add(files);
  };

  const closeBatch = () => {
    batch.clear();
    setCaption("");
    textareaRef.current?.focus();
  };

  const removeFromBatch = (id: string) => {
    batch.remove(id);
    if (batch.items.length <= 1) setCaption("");
  };

  const sendBatch = () => {
    const items = batch.take();
    if (items.length === 0) return;
    onFiles(items, caption);
    setCaption("");
    textareaRef.current?.focus();
  };

  // Xona ustiga tashlangan fayllar — o'sha oynaga (`ChatDropZone` → `attach`).
  useImperativeHandle(ref, () => ({ attach }));

  // Matn yo'q va tahrir emas — Telegram'dagidek yuborish o'rnida mikrofon.
  const showMic = !editing && !draft.trim() && recorder.isSupported;

  const applyEmoji = (emoji: string) => {
    const node = textareaRef.current;
    const next = insertAtCaret(draft, node?.selectionStart ?? draft.length, node?.selectionEnd ?? draft.length, emoji);
    setDraft(next.text);
    requestAnimationFrame(() => {
      node?.focus();
      node?.setSelectionRange(next.caret, next.caret);
    });
  };

  return (
    <div className="border-line bg-surface/80 shrink-0 border-t backdrop-blur-md">
      {editing ? (
        <ContextBar Icon={Pencil} title="Xabarni tahrirlash" body={editing.text || kindLabel(editing.kind)} onCancel={onCancelEdit} />
      ) : replyTo ? (
        <ContextBar
          title={`Javob: ${replyTo.isMine ? "siz" : (replyTo.sender?.fullName ?? "xodim")}`}
          body={replyTo.text || kindLabel(replyTo.kind)}
          onCancel={onCancelReply}
        />
      ) : null}

      {recorder.isRecording ? (
        <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
          <button
            type="button"
            aria-label="Yozishni bekor qilish"
            title="Yozishni bekor qilish"
            onClick={recorder.cancel}
            disabled={stoppingVoice}
            className="text-danger hover:bg-danger-soft shrink-0 rounded-lg p-2.5 transition-colors disabled:pointer-events-none disabled:opacity-50"
          >
            <Trash2 className="size-5" />
          </button>
          <div
            role="status"
            className="bg-danger-soft text-danger flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3.5 text-body font-medium"
          >
            <span className="bg-danger size-2 shrink-0 animate-pulse rounded-full" aria-hidden />
            <span className="truncate">Ovoz yozilmoqda</span>
            <span className="tabular ml-auto shrink-0">{formatDuration(recorder.seconds)}</span>
          </div>
          <Button
            size="icon-lg"
            aria-label="Ovozli xabarni yuborish"
            title="Ovozli xabarni yuborish"
            className="shrink-0"
            disabled={stoppingVoice}
            onClick={() => void sendVoice()}
          >
            {stoppingVoice ? <LoaderCircle className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
          </Button>
        </div>
      ) : (
      <div className="flex items-end gap-2 px-3 py-2.5 sm:px-4">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            attach(files);
          }}
        />

        <MediaSendDialog
          items={batch.items}
          caption={caption}
          onCaptionChange={setCaption}
          onAdd={batch.add}
          onRemove={removeFromBatch}
          onDuration={batch.setDuration}
          onSend={sendBatch}
          onClose={closeBatch}
        />

        {/* Tahrirda fayl almashtirilmaydi — PATCH faqat matnni o'zgartiradi. */}
        {!editing ? (
          <button
            type="button"
            aria-label="Rasm, video yoki fayl biriktirish"
            title="Rasm, video yoki fayl biriktirish"
            onClick={() => fileInputRef.current?.click()}
            className="text-ink-muted hover:bg-subtle hover:text-ink shrink-0 rounded-lg p-2.5 transition-colors"
          >
            <Paperclip className="size-5" />
          </button>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <textarea
            ref={textareaRef}
            value={draft}
            aria-label="Xabar matni"
            rows={1}
            placeholder={editing ? "Xabarni tuzating..." : "Xabar yozing…"}
            onChange={(event) => {
              setDraft(event.target.value);
              if (!editing) pingTyping();
            }}
            onBlur={stopTyping}
            onPaste={(event) => {
              // Nusxalangan rasm yoki fayl (Ctrl+V) — yuborish oynasiga; oddiy matn o'zgarmaydi.
              if (editing) return;
              const files = pastedFiles(event.clipboardData);
              if (files.length === 0) return;
              event.preventDefault();
              attach(files);
            }}
            onKeyDown={(event) => {
              // IME (kirill terish) tanlovi tugayotgan Enter — yuborish emas.
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
                return;
              }
              if (event.key === "Escape") {
                if (editing) {
                  event.preventDefault();
                  onCancelEdit();
                } else if (replyTo) {
                  event.preventDefault();
                  onCancelReply();
                }
              }
            }}
            className="bg-subtle border-line text-ink placeholder:text-ink-faint focus:border-brand focus:bg-surface field-sizing-content max-h-32 min-h-10 w-full resize-none rounded-xl border px-3.5 py-2.5 text-body transition-colors focus:outline-none"
          />
          {draft.length > COUNTER_FROM ? (
            <span
              className={cn(
                "tabular self-end px-1 text-fine",
                draft.trim().length > STAFF_TEXT_LIMIT ? "text-danger font-semibold" : "text-ink-faint",
              )}
            >
              {`${draft.trim().length} / ${STAFF_TEXT_LIMIT}`}
            </span>
          ) : null}
        </div>

        <EmojiPicker onPick={applyEmoji} />

        {showMic ? (
          <Button
            size="icon-lg"
            variant="outline"
            aria-label="Ovozli xabar yozish"
            title="Ovozli xabar yozish"
            onClick={startVoice}
            className="shrink-0"
          >
            <Mic className="size-4" />
          </Button>
        ) : (
          <Button
            size="icon-lg"
            aria-label={editing ? "Saqlash" : "Yuborish"}
            disabled={(!draft.trim() && !captionEdit) || isSaving}
            onClick={submit}
            className="shrink-0"
          >
            {isSaving ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : editing ? (
              <Pencil className="size-4" />
            ) : (
              <SendHorizontal className="size-4" />
            )}
          </Button>
        )}
      </div>
      )}
    </div>
  );
}

function ContextBar({
  Icon,
  title,
  body,
  onCancel,
}: {
  Icon?: typeof Pencil;
  title: string;
  body: string;
  onCancel: () => void;
}) {
  return (
    <div className="border-line bg-subtle/60 animate-in fade-in slide-in-from-bottom-2 flex items-center gap-2 border-b px-3 py-2 duration-200 sm:px-4">
      {Icon ? <Icon className="text-brand size-4 shrink-0" /> : null}
      <div className="border-brand min-w-0 flex-1 border-l-2 pl-2">
        <p className="text-ink-muted text-fine font-medium">{title}</p>
        <p className="text-ink truncate text-meta" data-no-translit>
          {body}
        </p>
      </div>
      <button type="button" onClick={onCancel} aria-label="Bekor qilish" className="text-ink-faint hover:text-ink rounded-md p-1.5">
        <X className="size-4" />
      </button>
    </div>
  );
}
