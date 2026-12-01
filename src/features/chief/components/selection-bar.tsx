"use client";

import { LoaderCircle, Truck, Undo2 } from "lucide-react";

import type { SelectionActions } from "../selection-actions";
import type { ReassignProgress } from "../use-reassign";

const GHOST =
  "border-rail-ink/30 text-rail-ink hover:bg-rail-hover inline-flex h-7.5 items-center gap-1.5 rounded-lg border px-3 text-dense font-semibold transition-colors duration-(--dur-micro) disabled:opacity-50";

/**
 * Belgilangan zakazlar paneli (egasi, 2026-11-30) — logistdagi suzuvchi
 * plashka andozasi. Bir bosish belgilaydi, ikki bosish detalni ochadi;
 * amallar faqat qayta taqsimlanadigan zakazlarga (`selection-actions.ts`).
 */
export function SelectionBar({
  count,
  selectableCount,
  actions,
  canDispatch,
  progress,
  onSelectAll,
  onClear,
  onAssign,
  onTake,
}: {
  count: number;
  /** Ko'rinib turgan qayta taqsimlanadigan zakazlar — «hammasini tanlash». */
  selectableCount: number;
  actions: SelectionActions;
  canDispatch: boolean;
  /** Kuryerdan olish ketayotgan bo'lsa. */
  progress: ReassignProgress | null;
  onSelectAll: () => void;
  onClear: () => void;
  onAssign: () => void;
  onTake: () => void;
}) {
  if (count === 0) return null;
  const busy = progress !== null;

  return (
    <div
      role="region"
      aria-label="Belgilangan zakazlar"
      className="bg-rail text-rail-ink elev-4 animate-in fade-in slide-in-from-bottom-3 fixed inset-x-3 bottom-20 z-40 mx-auto flex w-fit flex-wrap items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-dense duration-(--dur-standard) md:bottom-5 md:left-66 md:group-data-[sidebar=collapsed]/shell:left-17"
    >
      <b className="font-semibold">{`${count} ta tanlandi`}</b>
      {count < selectableCount ? (
        <button
          type="button"
          onClick={onSelectAll}
          disabled={busy}
          className="text-rail-accent hover:text-rail-ink text-meta font-medium transition-colors"
        >
          {`hammasini (${selectableCount})`}
        </button>
      ) : null}
      <span aria-hidden className="bg-rail-ink/20 h-5 w-px" />

      {canDispatch && actions.assignable.length > 0 ? (
        <button
          type="button"
          onClick={onAssign}
          disabled={busy}
          className="bg-amber text-amber-ink hover:bg-amber-hover inline-flex h-7.5 items-center gap-1.5 rounded-lg px-3 font-semibold transition-colors duration-(--dur-micro) disabled:opacity-50"
        >
          <Truck className="size-3.5" aria-hidden />
          {`${actions.isReassign ? "Almashtirish" : "Kuryerga berish"} (${actions.assignable.length})`}
        </button>
      ) : null}
      {canDispatch && actions.takeable.length > 0 ? (
        <button type="button" onClick={onTake} disabled={busy} className={GHOST}>
          {busy ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : <Undo2 className="size-3.5" aria-hidden />}
          {busy ? `Olinmoqda… ${progress.done}/${progress.total}` : `Olish (${actions.takeable.length})`}
        </button>
      ) : null}
      {actions.skipped > 0 ? (
        <span className="text-rail-ink-muted text-meta" title="Yetkazilgan, yopilgan yoki kuryer yakunlagan zakazga amal tegmaydi">
          {`${actions.skipped} tasiga amal yo'q`}
        </span>
      ) : null}

      <button
        type="button"
        onClick={onClear}
        disabled={busy}
        className="text-rail-ink-muted hover:text-rail-ink text-meta transition-colors"
      >
        Bekor
      </button>
    </div>
  );
}
