"use client";

import { FileText, Music, Play, Plus, SendHorizontal, X } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { formatDuration } from "../display";
import { formatSize as formatFileSize } from "../error-hints";
import { draggingFiles, isVisualKind, MEDIA_BATCH_LIMIT, mediaBatchTitle, pastedFiles } from "../media-batch";
import type { MediaBatchItem } from "../media-batch";

/**
 * Fayl yuborish oynasi — Telegram'dagidek: tanlangan rasm va videolar
 * katakda, hujjatlar ro'yxatda; har birini olib tashlash, yana qo'shish,
 * izoh yozish va bitta tugma bilan hammasini yuborish.
 *
 * Holat (fayllar, izoh) chaqiruvchida — oyna faqat ko'rsatadi. Fayllar
 * bo'lsa ochiq; oxirgisi olib tashlansa o'zi yopiladi.
 */
export function MediaSendDialog({
  items,
  caption,
  onCaptionChange,
  onAdd,
  onRemove,
  onDuration,
  onSend,
  onClose,
}: {
  items: readonly MediaBatchItem[];
  caption: string;
  onCaptionChange: (value: string) => void;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  /** Video metama'lumoti — davomiylik soniyada (xabar bilan yuboriladi). */
  onDuration: (id: string, seconds: number) => void;
  onSend: () => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);
  const [dropping, setDropping] = useState(false);

  const visual = items.filter((item) => isVisualKind(item.kind));
  const files = items.filter((item) => !isVisualKind(item.kind));
  const full = items.length >= MEDIA_BATCH_LIMIT;
  const totalSize = items.reduce((sum, item) => sum + item.file.size, 0);
  const single = visual.length === 1;

  return (
    <Dialog open={items.length > 0} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          captionRef.current?.focus();
        }}
        // Ochiq oynaga Ctrl+V — yana rasm yoki skrinshot qo'shiladi; oddiy matn izohga tushadi.
        onPaste={(event) => {
          const pasted = pastedFiles(event.clipboardData);
          if (pasted.length === 0) return;
          event.preventDefault();
          onAdd(pasted);
        }}
        // Ochiq oynaga ham sudrab tashlasa bo'ladi — orqadagi xona pardasi chiqmaydi.
        onDragOver={(event) => {
          if (!draggingFiles(event.dataTransfer.types)) return;
          event.preventDefault();
          event.stopPropagation();
          setDropping(true);
        }}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
          setDropping(false);
        }}
        onDrop={(event) => {
          if (!draggingFiles(event.dataTransfer.types)) return;
          event.preventDefault();
          event.stopPropagation();
          setDropping(false);
          onAdd(Array.from(event.dataTransfer.files));
        }}
        className={cn(
          "flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg",
          dropping && "ring-brand ring-2",
        )}
      >
        <div className="flex items-center gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-ink text-lg2 font-semibold">{mediaBatchTitle(items.map((item) => item.kind))}</DialogTitle>
            <DialogDescription className="text-ink-faint mt-1 text-meta">
              {`Jami ${formatFileSize(totalSize)}`}
            </DialogDescription>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Yopish" title="Yopish" onClick={onClose}>
            <X />
          </Button>
        </div>

        <div className="scrollbar-thin max-h-96 overflow-y-auto px-4 pb-3">
          {visual.length > 0 ? (
            <ul aria-label="Rasm va videolar" className={cn("grid gap-1.5", single ? "grid-cols-1" : "grid-cols-2")}>
              {visual.map((item, index) => (
                <li
                  key={item.id}
                  className={cn(
                    "bg-subtle relative overflow-hidden rounded-xl",
                    single ? null : "aspect-square",
                    // Toq sonda birinchisi keng — Telegram albomidagidek bo'sh katak qolmaydi.
                    !single && visual.length % 2 === 1 && index === 0 && "col-span-2 aspect-video",
                  )}
                >
                  <VisualPreview item={item} single={single} onDuration={onDuration} />
                  <RemoveButton name={item.file.name} onClick={() => onRemove(item.id)} overlay />
                </li>
              ))}
            </ul>
          ) : null}

          {files.length > 0 ? (
            <ul aria-label="Fayllar" className={cn("flex flex-col gap-1.5", visual.length > 0 && "mt-2")}>
              {files.map((item) => (
                <li key={item.id} className="bg-subtle flex items-center gap-3 rounded-xl px-3 py-2.5">
                  <span className="bg-brand-soft text-brand flex size-10 shrink-0 items-center justify-center rounded-lg">
                    {item.kind === "audio" ? <Music className="size-5" aria-hidden /> : <FileText className="size-5" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-ink block truncate text-dense font-medium" data-no-translit>
                      {item.file.name || "Fayl"}
                    </span>
                    <span className="text-ink-faint block text-meta">{formatFileSize(item.file.size)}</span>
                  </span>
                  <RemoveButton name={item.file.name} onClick={() => onRemove(item.id)} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="px-4 pb-3">
          <textarea
            ref={captionRef}
            value={caption}
            onChange={(event) => onCaptionChange(event.target.value)}
            onKeyDown={(event) => {
              // IME tanlovi tugayotgan Enter — yuborish emas.
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onSend();
              }
            }}
            rows={1}
            aria-label="Izoh"
            placeholder="Izoh qo'shing…"
            className="bg-subtle border-line text-ink placeholder:text-ink-faint focus:border-brand focus:bg-surface max-h-32 min-h-10 w-full resize-none rounded-xl border px-3.5 py-2.5 text-body transition-colors [field-sizing:content] focus:outline-none"
          />
        </div>

        <div className="border-line flex items-center gap-2 border-t px-4 py-3">
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            aria-hidden
            tabIndex={-1}
            onChange={(event) => {
              const picked = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (picked.length > 0) onAdd(picked);
            }}
          />
          <Button
            variant="ghost"
            disabled={full}
            title={full ? `Ko'pi bilan ${MEDIA_BATCH_LIMIT} ta fayl` : "Yana fayl qo'shish"}
            onClick={() => inputRef.current?.click()}
          >
            <Plus />
            Qo&apos;shish
          </Button>
          <span className="flex-1" />
          <Button variant="outline" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button onClick={onSend}>
            <SendHorizontal />
            {items.length > 1 ? `${items.length} tasini yuborish` : "Yuborish"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Katakdagi rasm yoki video — video birinchi kadri va davomiyligi bilan. */
function VisualPreview({
  item,
  single,
  onDuration,
}: {
  item: MediaBatchItem;
  single: boolean;
  onDuration: (id: string, seconds: number) => void;
}) {
  if (!item.previewUrl) return null;
  const fit = single ? "max-h-80 w-full object-contain" : "size-full object-cover";

  if (item.kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={item.previewUrl} alt={item.file.name || "Rasm"} className={cn("block", fit)} />
    );
  }

  return (
    <>
      {/* `#t=0.1` — brauzer qora kadr emas, videoning birinchi kadrini chizsin. */}
      <video
        src={`${item.previewUrl}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        aria-label={item.file.name || "Video"}
        onLoadedMetadata={(event) => onDuration(item.id, event.currentTarget.duration)}
        className={cn("block bg-black", fit)}
      />
      <span className="pointer-events-none absolute bottom-1.5 left-1.5 inline-flex h-6 items-center gap-1 rounded-full bg-black/60 px-2 text-meta font-semibold text-white">
        <Play className="size-3 fill-current" aria-hidden />
        <span className="tabular">{item.duration !== null ? formatDuration(item.duration) : "Video"}</span>
      </span>
    </>
  );
}

function RemoveButton({ name, onClick, overlay = false }: { name: string; onClick: () => void; overlay?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={name ? `${name} — olib tashlash` : "Olib tashlash"}
      title="Olib tashlash"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none",
        overlay
          ? "focus-visible:ring-brand absolute top-1.5 right-1.5 bg-black/55 text-white hover:bg-black/75"
          : "text-ink-muted hover:bg-surface hover:text-ink focus-visible:ring-brand",
      )}
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}
