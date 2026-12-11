"use client";

import { Building2, LayoutGrid, RefreshCw } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { BranchFilter } from "../use-sales-branches";

/**
 * Filial tanlagich — jadval ustidagi tugmalar qatori (egasi, 2026-12-11): «Hammasi»
 * va har filial bir bosishda. Bir nechta call-markazli filial (Qo'qon) tanlansa,
 * ostida markazlari chiqadi. Bitta filial — tanlov yo'q, hech narsa chizilmaydi.
 */
export function BranchTabs({ filter }: { filter: BranchFilter }) {
  const { branches, current } = filter;
  if (filter.failed) {
    return (
      <p role="status" className="bg-warn-soft text-warn flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3.5 py-2 text-meta font-medium">
        <span className="min-w-0 flex-1">Filiallar ro&apos;yxatini yuklab bo&apos;lmadi</span>
        <Button size="sm" variant="outline" onClick={filter.retry}>
          <RefreshCw />
          Qayta urinish
        </Button>
      </p>
    );
  }
  if (branches.length < 2) return null;
  const centers = current && current.branch.centers.length > 1 ? current.branch.centers : [];
  return (
    <div className="flex flex-col gap-2">
      <TabRow label="Filial">
        <Tab Icon={LayoutGrid} selected={current === null} onClick={() => filter.setBranch(null)}>
          Hammasi
        </Tab>
        {branches.map((branch) => (
          <Tab key={branch.id} Icon={Building2} selected={current?.branch.id === branch.id} onClick={() => filter.setBranch(branch.id)}>
            <span data-no-translit>{branch.name}</span>
            {branch.centers.length > 1 ? <span className="text-fine font-normal opacity-80">{`${branch.centers.length} ta markaz`}</span> : null}
          </Tab>
        ))}
      </TabRow>
      {current && centers.length > 0 ? (
        <TabRow label="Markaz">
          <Tab small selected={current.center === null} onClick={() => filter.setCenter(current.branch.id, null)}>
            Hamma markaz
          </Tab>
          {centers.map((center) => (
            <Tab key={center.id} small selected={current.center?.id === center.id} onClick={() => filter.setCenter(current.branch.id, center.id)}>
              <span data-no-translit>{center.name}</span>
            </Tab>
          ))}
        </TabRow>
      ) : null}
    </div>
  );
}

function TabRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5">
      {children}
    </div>
  );
}

/** Tanlangani — to'la brend rangida: qaysi filial ochiqligi bir qarashda ko'rinsin. */
function Tab({
  selected,
  small = false,
  Icon,
  onClick,
  children,
}: {
  selected: boolean;
  small?: boolean;
  Icon?: LucideIcon;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "focus-visible:ring-brand/45 inline-flex shrink-0 items-center gap-2 border font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none",
        small ? "h-8 rounded-lg px-3 text-meta" : "h-10 rounded-xl px-4 text-dense",
        selected
          ? small
            ? "border-brand bg-brand-soft text-brand"
            : "border-brand bg-brand text-brand-ink"
          : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink",
      )}
    >
      {Icon ? <Icon aria-hidden className="size-4 shrink-0" /> : null}
      {children}
    </button>
  );
}
