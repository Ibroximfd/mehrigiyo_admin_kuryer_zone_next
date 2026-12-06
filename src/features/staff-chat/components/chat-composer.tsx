"use client";

import { LoaderCircle, Paperclip, Pencil, SendHorizontal, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { kindLabel } from "../display";
import { insertAtCaret } from "../emoji";
import { TEXT_TOO_LONG_TEXT } from "../error-hints";
import { sendChatCommand } from "../live";
import { isStaffTextTooLong, STAFF_TEXT_LIMIT } from "../types";
import type { StaffMessage } from "../types";
import { EmojiPicker } from "./emoji-picker";

/** «Yozmoqda» belgisi shu oraliqdan tez-tez yuborilmaydi. */
const TYPING_EVERY_MS = 3000;

/** Chegaraga shuncha qolganda belgilar sanog'i chiqadi. */
const COUNTER_FROM = STAFF_TEXT_LIMIT - 300;

/**
 * Yozish maydoni — logist saytidagi bilan bir xil: Enter — yuborish,
 * Shift+Enter — yangi qator, emoji, bir nechta fayl (har biri alohida xabar),
 * nusxalangan rasmni joylash, javob va tahrir qatori. Tahrirda fayl ostidagi
 * izoh bo'shatilishi mumkin. Matn chegarasi 4096 (185 §3.7).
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
  onEditSave,
}: {
  channelId: number;
  replyTo: StaffMessage | null;
  editing: StaffMessage | null;
  isSaving: boolean;
  onCancelReply: () => void;
  onCancelEdit: () => void;
  onSubmit: (text: string) => void;
  onFiles: (files: File[]) => void;
  onEditSave: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  // Tahrir boshlandi yoki tugadi — maydon shu xabar matni bilan to'ladi / bo'shaydi.
  const [editingId, setEditingId] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingAt = useRef(0);

  const currentEditId = editing?.id ?? null;
  if (currentEditId !== editingId) {
    setEditingId(currentEditId);
    setDraft(editing ? editing.text : "");
  }

  const captionEdit = editing !== null && editing.file !== null;

  const stopTyping = () => {
    if (typingAt.current === 0) return;
    typingAt.current = 0;
    sendChatCommand({ action: "typing", channel_id: channelId, is_typing: false });
  };

  const pingTyping = () => {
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

      <div className="flex items-end gap-2 px-3 py-2.5 sm:px-4">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => {
            onFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />

        {/* Tahrirda fayl almashtirilmaydi — PATCH faqat matnni o'zgartiradi. */}
        {!editing ? (
          <button
            type="button"
            aria-label="Fayl biriktirish"
            title="Fayl biriktirish"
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
              // Nusxalangan rasm (skrinshot) — fayl bo'lib ketadi.
              const files = Array.from(event.clipboardData.files);
              if (files.length === 0 || editing) return;
              event.preventDefault();
              onFiles(files);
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
      </div>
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
