"use client";

import { ArrowLeft, SearchX, UsersRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { SearchInput } from "@/components/kit/search-input";
import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Skeleton } from "@/components/ui/skeleton";

import { filterPeerRows, groupPeerRows } from "../chief-chat";
import type { ChiefPeerRow } from "../chief-chat";
import type { PeerListState } from "./chat-peer-list";
import { PeerPickRow } from "./peer-pick-row";

/**
 * «Yangi chat» (egasi, 2026-12-06) — Telegram'dagi kontaktlar kabi: ro'yxat
 * o'rnida hamma filial logistlari (o'z hubimiz tepada), qidiruv bilan.
 * Tanlansa lichka ochiladi; chat ro'yxatda birinchi xabardan keyin qoladi.
 */
export function NewChatPanel({
  rows,
  ownFilialId,
  state,
  errorText,
  pendingKey,
  onPick,
  onBack,
  onRetry,
}: {
  rows: ChiefPeerRow[];
  ownFilialId: number | null;
  state: PeerListState;
  errorText: string | null;
  pendingKey: string | null;
  onPick: (row: ChiefPeerRow) => void;
  onBack: () => void;
  onRetry: () => void;
}) {
  const [search, setSearch] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const visible = useMemo(() => filterPeerRows(rows, search), [rows, search]);
  const groups = useMemo(() => groupPeerRows(visible, ownFilialId), [visible, ownFilialId]);
  const grouped = groups.length > 1;

  // Panel ochilishi bilan qidiruvga yozish mumkin bo'lsin.
  useEffect(() => {
    rootRef.current?.querySelector<HTMLInputElement>("input[type='search'], input")?.focus();
  }, []);

  return (
    <div
      ref={rootRef}
      className="animate-in fade-in slide-in-from-left-2 flex h-full min-h-0 flex-col duration-200"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onBack();
        }
      }}
    >
      <div className="border-line flex shrink-0 items-center gap-1.5 border-b px-2 py-2.5">
        <button
          type="button"
          aria-label="Chatlarga qaytish"
          title="Chatlarga qaytish"
          onClick={onBack}
          className="text-ink-muted hover:bg-subtle hover:text-ink focus-visible:ring-brand/40 rounded-lg p-2 outline-none transition-colors focus-visible:ring-2"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-ink text-title truncate font-bold">Yangi chat</h1>
          <p className="text-ink-faint truncate text-meta">Logistni tanlang — chat birinchi xabardan keyin ro&apos;yxatda qoladi</p>
        </div>
      </div>
      <div className="shrink-0 px-3 pt-3 pb-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Logist yoki filial" autoFocusShortcut={false} />
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {state === "loading" ? (
          <div className="space-y-1 px-1" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div key={index} className="flex items-center gap-3 p-2.5">
                <Skeleton className="size-9 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/3 rounded" />
                  <Skeleton className="h-3 w-1/3 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : state === "error" ? (
          <ErrorView message={errorText ?? "Logistlar ro'yxatini yuklab bo'lmadi"} onRetry={onRetry} />
        ) : rows.length === 0 ? (
          <EmptyView
            Icon={UsersRound}
            title="Faol logist yo'q"
            description="Logistlar faollashtirilgach, ular shu ro'yxatda chiqadi."
          />
        ) : visible.length === 0 ? (
          <EmptyView Icon={SearchX} title="Logist topilmadi" description="Ism yoki filial nomini boshqacha yozib ko'ring." />
        ) : (
          groups.map((group) => (
            <section key={group.key} className="pb-1">
              {grouped ? (
                <h2 className="text-ink-faint flex items-baseline gap-1.5 px-2.5 pt-2 pb-1.5 text-micro uppercase">
                  {group.filial?.name ? (
                    <span className="min-w-0 truncate" data-no-translit title={group.filial.name}>
                      {group.filial.name}
                    </span>
                  ) : (
                    <span className="min-w-0 truncate">Filialsiz</span>
                  )}
                  {group.own ? <span className="text-brand shrink-0 normal-case">O&apos;z filialingiz</span> : null}
                </h2>
              ) : (
                <h2 className="text-ink-faint px-2.5 pt-1 pb-1.5 text-micro uppercase">Logistlar</h2>
              )}
              <ul className="flex flex-col gap-0.5">
                {group.rows.map((row) => (
                  <PeerPickRow
                    key={row.key}
                    row={row}
                    pending={pendingKey === row.key}
                    disabled={pendingKey !== null}
                    onPick={onPick}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
