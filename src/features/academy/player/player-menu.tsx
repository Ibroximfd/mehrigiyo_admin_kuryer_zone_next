"use client";

import { Check, ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import type { Rendition } from "../types";

import { autoQualityLabel, PLAYBACK_RATES, rateLabel, renditionLabel } from "./player-logic";

/**
 * Sozlamalar oynasi (sifat va tezlik) — pleyer ichida, portalsiz: to'liq
 * ekranda ham ko'rinadi (portal `body` ga chiqsa to'liq ekran ustida
 * chizilmaydi).
 */
export function PlayerMenu({
  renditions,
  quality,
  levelLabel,
  rate,
  onQuality,
  onRate,
  buttonClass,
}: {
  renditions: readonly Rendition[];
  quality: string;
  /** Avto rejimda hozir o'ynayotgan sifat. */
  levelLabel: string | null;
  rate: number;
  onQuality: (quality: string) => void;
  onRate: (rate: number) => void;
  buttonClass: string;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<"root" | "quality" | "rate">("root");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const selected = renditions.find((item) => item.id === quality) ?? null;
  const qualityText = selected ? renditionLabel(selected) : autoQualityLabel(levelLabel);

  const choose = (action: () => void) => {
    action();
    setPage("root");
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Sozlamalar"
        title="Sozlamalar"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setPage("root");
          setOpen((value) => !value);
        }}
        className={buttonClass}
      >
        <Settings aria-hidden className={cn("size-5 transition-transform", open && "rotate-45")} />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Sozlamalar"
          className="bg-rail/95 text-rail-ink absolute right-0 bottom-full mb-2 w-60 rounded-xl p-1.5 shadow-e3"
        >
          {page === "root" ? (
            <>
              {renditions.length > 0 ? (
                <MenuRow label="Sifat" value={qualityText} onClick={() => setPage("quality")} />
              ) : null}
              <MenuRow label="Tezlik" value={rate === 1 ? "Oddiy" : rateLabel(rate)} onClick={() => setPage("rate")} />
            </>
          ) : null}

          {page === "quality" ? (
            <>
              <MenuBack label="Sifat" onClick={() => setPage("root")} />
              <MenuOption
                label={autoQualityLabel(levelLabel)}
                checked={!selected}
                onClick={() => choose(() => onQuality("auto"))}
              />
              {renditions.map((rendition) => (
                <MenuOption
                  key={rendition.id}
                  label={renditionLabel(rendition)}
                  checked={selected?.id === rendition.id}
                  onClick={() => choose(() => onQuality(rendition.id))}
                />
              ))}
            </>
          ) : null}

          {page === "rate" ? (
            <>
              <MenuBack label="Tezlik" onClick={() => setPage("root")} />
              {PLAYBACK_RATES.map((value) => (
                <MenuOption
                  key={value}
                  label={value === 1 ? "Oddiy" : rateLabel(value)}
                  checked={value === rate}
                  onClick={() => choose(() => onRate(value))}
                />
              ))}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const ROW =
  "text-dense flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none transition-colors hover:bg-rail-ink/10 focus-visible:bg-rail-ink/10";

function MenuRow({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={ROW}>
      <span className="flex-1">{label}</span>
      <span className="text-rail-ink-muted tabular-nums">{value}</span>
      <ChevronRight aria-hidden className="text-rail-ink-muted size-4" />
    </button>
  );
}

function MenuBack({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(ROW, "border-rail-ink/15 mb-1 rounded-b-none border-b font-semibold")}
    >
      <ChevronLeft aria-hidden className="size-4" />
      {label}
    </button>
  );
}

function MenuOption({ label, checked, onClick }: { label: string; checked: boolean; onClick: () => void }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} onClick={onClick} className={ROW}>
      <Check aria-hidden className={cn("size-4 shrink-0", checked ? "opacity-100" : "opacity-0")} />
      <span className="flex-1 tabular-nums">{label}</span>
    </button>
  );
}
