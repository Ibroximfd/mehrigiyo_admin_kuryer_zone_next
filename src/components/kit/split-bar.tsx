"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

/** Bo'lak rangi — zakaz holati ranglari butun saytdagi bilan bir xil. */
export type SplitTone = "brand" | "teal" | "blue" | "amber" | "ok" | "danger";

export const SPLIT_FILL: Record<SplitTone, string> = {
  brand: "bg-brand",
  teal: "bg-(--order-confirmed-mark)",
  blue: "bg-(--order-shipping-mark)",
  amber: "bg-(--order-review-mark)",
  ok: "bg-(--order-delivered-mark)",
  danger: "bg-(--order-cancelled-mark)",
};

export type SplitPart = {
  key: string;
  label: string;
  /** Chiziqdagi ulush — faqat eni uchun; ekrandagi son `shown`. */
  value: number | null;
  shown: React.ReactNode;
  tone: SplitTone;
  /** Berilsa — bosiladi (shu sonning zakazlari). */
  onClick?: () => void;
  /** Bosiladigan bo'lakning to'liq nomi (ekran o'quvchisi uchun). */
  action?: string;
};

/**
 * Bitta butun — bo'laklarga bo'lingan chiziq va ostida nomlari. Sonlarni sayt
 * qo'shmaydi: bo'lak eni serverning o'z sonlaridan, yig'indi yozilmaydi.
 * Nom ustiga borilsa — chiziqda faqat o'sha bo'lak yorqin qoladi.
 */
export function SplitBar({
  label,
  parts,
  order = 0,
  className,
}: {
  /** Chiziq nimani ko'rsatadi — ekran o'quvchisi uchun. */
  label: string;
  parts: readonly SplitPart[];
  /** Kirish animatsiyasidagi tartib. */
  order?: number;
  className?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const filled = parts.filter((part) => (part.value ?? 0) > 0);
  return (
    <div className={cn("flex min-w-0 flex-col gap-2.5", className)} onPointerLeave={() => setActive(null)}>
      <div
        role="img"
        aria-label={label}
        className={cn("bar-reveal flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full", filled.length === 0 && "bg-subtle")}
        style={{ "--fx-i": order } as React.CSSProperties}
      >
        {filled.map((part) => (
          <span
            key={part.key}
            onPointerEnter={() => setActive(part.key)}
            className={cn("bar-part h-full min-w-1 basis-0", SPLIT_FILL[part.tone], active !== null && active !== part.key && "opacity-30")}
            // Bo'lak eni — hisoblangan qiymat, token emas.
            style={{ flexGrow: part.value ?? 0 }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
        {parts.map((part) => (
          <li key={part.key} onPointerEnter={() => setActive(part.key)}>
            <SplitLegend part={part} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function SplitLegend({ part }: { part: SplitPart }) {
  const body = (
    <>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", SPLIT_FILL[part.tone])} />
      <span className="text-ink-muted">{part.label}</span>
      <span className="text-ink font-semibold">{part.shown}</span>
    </>
  );
  const shell = "inline-flex items-baseline gap-1.5 text-dense";
  if (!part.onClick) return <span className={shell}>{body}</span>;
  return (
    <button
      type="button"
      onClick={part.onClick}
      aria-label={part.action}
      className={cn(shell, "decoration-ink-faint relative rounded-sm underline-offset-4 hover:underline")}
    >
      {body}
    </button>
  );
}
