"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { UsersRound } from "lucide-react";
import { useState } from "react";

import { SearchInput } from "@/components/kit/search-input";
import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Skeleton } from "@/components/ui/skeleton";
import type { Courier } from "@/features/couriers/types";
import { errorMessage } from "@/lib/api-client";
import { matchesSearch } from "@/lib/search";
import { cn } from "@/lib/utils";

/** Shundan ko'p kuryer bo'lsa qidiruv chiqadi. */
const SEARCH_FROM = 6;

/**
 * Kuryer tanlash ro'yxati — ommaviy berish oynalari uchun bitta (filtr bo'yicha,
 * belgilanganlar, tuman zonasi o'zgarganda). Faol kuryerlar: `preferredIds`
 * (masalan shu zonaning kuryerlari) avval, keyin smenadagilar, keyin qo'lida
 * kamroq zakazi borlar.
 */
export function CourierPicker({
  couriers,
  picked,
  onPick,
  disabled = false,
  preferredIds,
}: {
  couriers: UseQueryResult<Courier[]>;
  picked: Courier | null;
  onPick: (courier: Courier) => void;
  disabled?: boolean;
  preferredIds?: ReadonlySet<number>;
}) {
  const [query, setQuery] = useState("");
  const active = (couriers.data ?? []).filter((courier) => courier.isActive);
  const preferred = (courier: Courier) => Number(preferredIds?.has(courier.id) ?? false);
  const visible = active
    .filter((courier) => matchesSearch(courier.fullName, query, courier.phone))
    .sort(
      (a, b) =>
        preferred(b) - preferred(a) ||
        Number(b.live.onShift) - Number(a.live.onShift) ||
        (a.load ?? 0) - (b.load ?? 0),
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {active.length > SEARCH_FROM ? (
        <SearchInput value={query} onChange={setQuery} placeholder="Kuryer qidirish" autoFocusShortcut={false} />
      ) : null}
      <div className="scrollbar-thin -mx-1 min-h-48 flex-1 overflow-y-auto px-1">
        {couriers.isPending ? (
          <div className="space-y-2" aria-busy>
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : couriers.isError ? (
          <ErrorView
            message={errorMessage(couriers.error, "Kuryerlarni yuklashda xatolik")}
            onRetry={() => void couriers.refetch()}
          />
        ) : active.length === 0 ? (
          <EmptyView Icon={UsersRound} title="Faol kuryer yo'q" description="Avval «Kuryerlar» bo'limida kuryer qo'shing." />
        ) : visible.length === 0 ? (
          <p className="text-ink-faint py-8 text-center text-meta">Hech kim topilmadi</p>
        ) : (
          <ul role="radiogroup" aria-label="Kuryer" className="space-y-1.5">
            {visible.map((courier) => (
              <CourierOption
                key={courier.id}
                courier={courier}
                checked={picked?.id === courier.id}
                disabled={disabled}
                onPick={() => onPick(courier)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CourierOption({
  courier,
  checked,
  disabled,
  onPick,
}: {
  courier: Courier;
  checked: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const zone = courier.zones[0]?.name ?? null;
  return (
    <li>
      <button
        type="button"
        role="radio"
        aria-checked={checked}
        disabled={disabled}
        onClick={onPick}
        className={cn(
          "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
          "focus-visible:ring-brand/40 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60",
          checked ? "border-brand bg-brand-soft" : "border-line hover:bg-subtle",
        )}
      >
        <span
          aria-hidden
          className={cn("size-2 shrink-0 rounded-full", courier.live.onShift ? "bg-ok" : "bg-ink-faint")}
          title={courier.live.onShift ? "Smenada" : "Smenada emas"}
        />
        <span className="min-w-0 flex-1">
          <span className="text-ink block truncate text-dense font-semibold" data-no-translit>
            {courier.fullName}
          </span>
          <span className="text-ink-faint block truncate text-meta">
            {zone ? <span data-no-translit>{zone}</span> : "zonasiz"}
            {courier.live.onShift ? " · smenada" : " · smenada emas"}
          </span>
        </span>
        <span className="text-right">
          <span className="text-ink tabular block text-dense font-semibold">{courier.load ?? 0}</span>
          <span className="text-ink-faint block text-fine">qo&apos;lida</span>
        </span>
      </button>
    </li>
  );
}
