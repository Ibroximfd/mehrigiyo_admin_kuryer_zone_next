"use client";

import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { draggingFiles } from "../media-batch";

/**
 * Chat ustiga fayl sudrab tashlash (Telegram'dagidek): sudralayotgan narsa
 * fayl bo'lsa xona ustida parda chiqadi, tashlanganda fayllar yuborish
 * oynasiga tushadi. Matn yoki havola sudralsa — hech narsa o'zgarmaydi.
 *
 * `disabled` — tahrir rejimi yoki a'zo bo'lmagan muhokama: fayl yuborib
 * bo'lmaydi. Shunda ham fayl ushlanadi (kursor «taqiq»): aks holda brauzer
 * faylni o'zi ochib, sahifa va yozilgan matn yo'qoladi.
 */
export function ChatDropZone({
  disabled = false,
  onFiles,
  className,
  children,
}: {
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(false);
  /** Ichki elementlar orasida yurganda `dragleave` ko'p keladi — chuqurlik sanaladi. */
  const depth = useRef(0);

  const reset = () => {
    depth.current = 0;
    setActive(false);
  };

  return (
    <div
      className={cn("relative", className)}
      onDragEnter={(event) => {
        if (disabled || !draggingFiles(event.dataTransfer.types)) return;
        event.preventDefault();
        depth.current += 1;
        setActive(true);
      }}
      onDragOver={(event) => {
        if (!draggingFiles(event.dataTransfer.types)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = disabled ? "none" : "copy";
      }}
      onDragLeave={() => {
        if (depth.current === 0) return;
        depth.current -= 1;
        if (depth.current === 0) setActive(false);
      }}
      onDrop={(event) => {
        if (!draggingFiles(event.dataTransfer.types)) return;
        event.preventDefault();
        reset();
        if (disabled) return;
        const files = Array.from(event.dataTransfer.files);
        if (files.length > 0) onFiles(files);
      }}
    >
      {children}
      {active ? (
        <div
          aria-hidden
          className="border-brand bg-surface/90 text-brand animate-in fade-in pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed backdrop-blur-sm duration-150"
        >
          <ImagePlus className="size-9" />
          <p className="text-lg2 font-semibold">Fayllarni shu yerga tashlang</p>
          <p className="text-ink-muted text-dense">Rasm, video yoki hujjat — yuborishdan oldin ko&apos;rasiz</p>
        </div>
      ) : null}
    </div>
  );
}
