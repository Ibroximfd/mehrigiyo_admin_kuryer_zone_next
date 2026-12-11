"use client";

import { BellOff, LoaderCircle, MessagesSquare, Pin, RefreshCw, SearchX, SquarePen, WifiOff } from "lucide-react";
import { memo, useMemo } from "react";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { SearchInput } from "@/components/kit/search-input";
import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { parseDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { groupPeerRows, peerScopeText, presenceLabel } from "../chief-chat";
import type { ChiefPeerRow, PeerRowGroup } from "../chief-chat";
import { kindLabel, listTime } from "../display";
import { PeerPickRow } from "./peer-pick-row";
import { PresenceText, WithOnlineDot } from "./peer-presence";

export type PeerListState = "loading" | "error" | "ready";

/**
 * Chatlar — faqat yozishmasi bor logistlar (egasi, 2026-12-06: hamma logist
 * oldindan ochiq turmaydi). Yangi suhbat — sarlavhadagi «Yangi chat» yoki
 * qidiruvdagi «Yangi chat boshlash» bo'limidan. Tartib serverda (qadalgan →
 * oxirgi xabar); qator logist saytidagi «Bosh kuryerlar» qatori bilan bir xil.
 * Onlayn holat — `peers/` va `staff_presence` dan (205 A4); server bermasa
 * chizilmaydi. Bir nechta filial kelsa (192 §2.3) — filial
 * sarlavhalari bilan, o'z hubimiz tepada; bitta filial — avvalgidek tekis.
 */
export function ChatPeerList({
  rows,
  suggestions,
  total,
  ownFilialId,
  state,
  errorText,
  offline,
  search,
  onSearchChange,
  activeChannelId,
  pendingKey,
  onSelect,
  onRetry,
  onCompose,
  isRefreshing,
  pinned = null,
}: {
  /** Qidiruvga mos yozishmalar. */
  rows: ChiefPeerRow[];
  /** Qidiruvda yozishmasi yo'q mos logistlar — «Yangi chat boshlash». */
  suggestions: ChiefPeerRow[];
  /** Qidiruvsiz yozishmalar soni — «topilmadi» va «hali yo'q» ajratiladi. */
  total: number;
  /** O'z hubimiz (`chief/me.filial`) — guruhlar boshida; noma'lum — `null`. */
  ownFilialId: number | null;
  state: PeerListState;
  errorText: string | null;
  offline: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  activeChannelId: number | null;
  pendingKey: string | null;
  onSelect: (row: ChiefPeerRow) => void;
  onRetry: () => void;
  /** «Yangi chat» — logist tanlash paneli. */
  onCompose: () => void;
  isRefreshing: boolean;
  /** Ro'yxat tepasida doim turadigan qator — kuryerlar guruhi; qidiruv uni yashirmaydi. */
  pinned?: React.ReactNode;
}) {
  const groups = useMemo(() => groupPeerRows(rows, ownFilialId), [rows, ownFilialId]);
  const grouped = state === "ready" && groups.length > 1;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-line flex shrink-0 items-center gap-2 border-b px-3 py-3">
        <h1 className="text-ink text-title min-w-0 flex-1 truncate font-bold">Chat</h1>
        <button
          type="button"
          aria-label="Yangi chat"
          title="Yangi chat"
          disabled={state !== "ready"}
          onClick={onCompose}
          className="text-brand hover:bg-brand-soft focus-visible:ring-brand/40 rounded-lg p-2 outline-none transition-colors focus-visible:ring-2 disabled:opacity-60"
        >
          <SquarePen className="size-4.5" />
        </button>
        <button
          type="button"
          aria-label="Ro'yxatni yangilash"
          title="Ro'yxatni yangilash"
          disabled={isRefreshing}
          onClick={onRetry}
          className="text-ink-muted hover:bg-subtle hover:text-ink focus-visible:ring-brand/40 rounded-lg p-2 outline-none transition-colors focus-visible:ring-2 disabled:opacity-60"
        >
          <RefreshCw className={cn("size-4", isRefreshing && "animate-spin")} />
        </button>
      </div>
      <div className="shrink-0 px-3 pt-3 pb-2">
        <SearchInput value={search} onChange={onSearchChange} placeholder="Logist yoki filial" autoFocusShortcut={false} />
      </div>

      {offline ? (
        <p role="status" className="bg-warn-soft text-warn mx-3 mb-2 flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-meta font-medium">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          Internet yo&apos;q — xabarlar ulanish tiklangach keladi
        </p>
      ) : null}

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {pinned}
        {grouped || state !== "ready" || rows.length === 0 ? null : (
          <p className="text-ink-faint px-2 pt-1 pb-1.5 text-micro uppercase">Chatlar</p>
        )}
        {state === "loading" ? (
          <div className="space-y-1 px-1" aria-hidden>
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="flex items-center gap-3 p-2.5">
                <Skeleton className="size-11 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/3 rounded" />
                  <Skeleton className="h-3 w-1/2 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : state === "error" ? (
          <ErrorView message={errorText ?? "Logistlar ro'yxatini yuklab bo'lmadi"} onRetry={onRetry} />
        ) : total === 0 && suggestions.length === 0 && !search.trim() ? (
          <EmptyView
            Icon={MessagesSquare}
            title="Hali yozishma yo'q"
            description="Logistga birinchi bo'lib yozing — chat shu yerda paydo bo'ladi."
            action={
              <Button onClick={onCompose}>
                <SquarePen />
                Yangi chat
              </Button>
            }
          />
        ) : rows.length === 0 && suggestions.length === 0 ? (
          <EmptyView Icon={SearchX} title="Logist topilmadi" description="Ism yoki filial nomini boshqacha yozib ko'ring." />
        ) : (
          groups.map((group) => (
            <section key={group.key} className="pb-1">
              {grouped ? <GroupHeader group={group} /> : null}
              <ul className="flex flex-col gap-0.5">
                {group.rows.map((row) => (
                  <PeerRow
                    key={row.key}
                    row={row}
                    active={row.channelId !== null && row.channelId === activeChannelId}
                    pending={pendingKey === row.key}
                    onSelect={onSelect}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
        {state === "ready" && suggestions.length > 0 ? (
          <section aria-label="Yangi chat boshlash" className="pt-1">
            <h2 className="text-ink-faint px-2 pt-2 pb-1.5 text-micro uppercase">Yangi chat boshlash</h2>
            <ul className="flex flex-col gap-0.5">
              {suggestions.map((row) => (
                <PeerPickRow
                  key={row.key}
                  row={row}
                  pending={pendingKey === row.key}
                  disabled={pendingKey !== null}
                  onPick={onSelect}
                />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}

/** Filial sarlavhasi: nomi (server yozuvi — o'girilmaydi) va o'z hubimiz belgisi. */
function GroupHeader({ group }: { group: PeerRowGroup }) {
  return (
    <h2 className="text-ink-faint flex items-baseline gap-1.5 px-2 pt-2 pb-1.5 text-micro uppercase">
      {group.filial?.name ? (
        <span className="min-w-0 truncate" data-no-translit title={group.filial.name}>
          {group.filial.name}
        </span>
      ) : (
        <span className="min-w-0 truncate">Filialsiz</span>
      )}
      {group.own ? <span className="text-brand shrink-0 normal-case">O&apos;z filialingiz</span> : null}
    </h2>
  );
}

/** Matnsiz oxirgi xabar: o'chirilgani — «Xabar o'chirildi» (§16d), media — turi. */
function previewOf(row: ChiefPeerRow): string {
  if (row.previewText) return row.previewText;
  const last = row.peer.channel?.lastMessage;
  if (last?.deleted) return "Xabar o'chirildi";
  if (last) return kindLabel(last.kind);
  return "Hali yozishma yo'q";
}

const PeerRow = memo(function PeerRow({
  row,
  active,
  pending,
  onSelect,
}: {
  row: ChiefPeerRow;
  active: boolean;
  pending: boolean;
  onSelect: (row: ChiefPeerRow) => void;
}) {
  const { peer } = row;
  const at = parseDate(row.previewAt);
  const scope = peerScopeText(peer);
  const presence = presenceLabel(peer.presence);
  const count = row.unread;

  return (
    <li
      className={cn(
        "flex items-center rounded-xl transition-colors duration-(--dur-micro)",
        active ? "bg-brand-soft" : row.pinned ? "bg-subtle/70 hover:bg-subtle" : "hover:bg-subtle",
      )}
    >
      <button
        type="button"
        disabled={pending}
        onClick={() => onSelect(row)}
        aria-current={active ? "true" : undefined}
        aria-busy={pending || undefined}
        className="focus-visible:ring-brand/45 flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2.5 text-left outline-none focus-visible:ring-2"
      >
        <WithOnlineDot online={peer.presence?.online ?? false}>
          <InitialsAvatar name={peer.fullName} personId={peer.peerId} src={peer.avatarUrl} size="lg" />
        </WithOnlineDot>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline gap-2">
            <span className="text-ink min-w-0 flex-1 truncate text-body font-semibold" data-no-translit>
              {peer.fullName || peer.roleLabel}
            </span>
            {pending ? (
              <LoaderCircle className="text-ink-faint size-3.5 shrink-0 animate-spin self-center" aria-hidden />
            ) : at ? (
              <span className="text-ink-faint tabular shrink-0 font-mono text-meta">{listTime(at)}</span>
            ) : null}
          </span>
          {scope || presence ? (
            <span className="text-ink-faint truncate text-meta" title={scope || undefined}>
              {scope ? <span data-no-translit>{scope}</span> : null}
              {scope && presence ? " · " : null}
              <PresenceText presence={peer.presence} />
            </span>
          ) : null}
          <span className="flex items-center gap-2">
            <span className="text-ink-muted min-w-0 flex-1 truncate text-dense">
              {row.previewText ? <span data-no-translit>{row.previewText}</span> : previewOf(row)}
            </span>
            {row.pinned ? <Pin role="img" aria-label="Qadalgan" className="text-ink-faint size-3.5 shrink-0" /> : null}
            {row.muted ? <BellOff role="img" aria-label="Ovozi o'chirilgan" className="text-ink-faint size-3.5 shrink-0" /> : null}
            {count > 0 ? (
              <span
                className={cn(
                  "tabular flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-meta font-bold",
                  row.muted ? "bg-line text-ink-muted" : "bg-brand text-brand-ink",
                )}
              >
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
});
