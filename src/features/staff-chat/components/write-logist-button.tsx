"use client";

import { useQuery } from "@tanstack/react-query";
import { MessageSquarePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { SearchInput } from "@/components/kit/search-input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useChiefMe } from "@/features/chief/use-chief-me";
import { queryKeys } from "@/lib/query-keys";
import { ROUTES } from "@/lib/routes";

import { fetchChatPeers } from "../api";
import { chiefPeerRows, filterPeerRows } from "../chief-chat";
import type { ChiefPeerRow } from "../chief-chat";
import { directTargetParam } from "../direct-draft";
import type { DirectTarget } from "../direct-draft";
import { PeerPickRow } from "./peer-pick-row";

/**
 * Chat havolasi va birinchi xabarga biriktiriladigan zakaz: lichka bor —
 * `?channel=`, yo'q — `?to=staff:12` (205 A1.3: kanal birinchi xabar bilan ochiladi).
 */
export function logistChatHref(
  target: { channelId: number } | DirectTarget,
  order: { id: string; orderNumber: string },
): string {
  const query = new URLSearchParams(
    "channelId" in target ? { channel: String(target.channelId) } : { to: directTargetParam(target) },
  );
  query.set("attach", order.id);
  query.set("attach_no", order.orderNumber);
  return `${ROUTES.chat}?${query.toString()}`;
}

/** Zakazni bergan logist (javob 192 §2.1, `dispatched_by.user_id`) — ro'yxat tepasida, bir bosishda lichka. */
export type DispatcherPeer = { id: number; fullName: string };

/**
 * Zakaz oynasidagi «Logistga yozish» (hujjat 179 §F.2): logist tanlanadi
 * (`peers/`) va chat zakaz kartasi bilan ochiladi — karta birinchi xabarga
 * biriktiriladi. Tanlashda kanal OCHILMAYDI (205 A1.3): lichka bor — o'sha,
 * yo'q — qoralama xona, kanal birinchi xabar bilan paydo bo'ladi. Zakazni
 * bergan logist ma'lum bo'lsa (192 §2.1) — u oldindan tanlangan qator
 * (`peer_kind: "staff", peer_id: user_id`); boshqasini ro'yxatdan tanlash
 * mumkin. `null` — eski oqim. Chat yo'q serverda tugma chiqmaydi.
 */
export function WriteLogistButton({
  order,
  dispatcher = null,
}: {
  order: { id: string; orderNumber: string };
  dispatcher?: DispatcherPeer | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  // 192 §2.3: hamma filial logistlari — o'z hub tepada (chat ekrani bilan bir xil).
  const ownFilialId = useChiefMe().me?.filial?.id ?? null;

  const peers = useQuery({
    queryKey: queryKeys.staffChatPeers,
    queryFn: ({ signal }) => fetchChatPeers(null, signal),
    staleTime: 30_000,
    retry: false,
  });
  if (peers.isError) return null;

  const allRows = chiefPeerRows(peers.data ?? [], [], ownFilialId);
  const isDispatcher = (row: ChiefPeerRow) =>
    Boolean(dispatcher && row.peer.kind === "staff" && row.peer.peerId === dispatcher.id);
  // Bergan logist tepada alohida — ro'yxatda takrorlanmaydi.
  const rows = filterPeerRows(allRows, search).filter((row) => !isDispatcher(row));

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  const pick = (row: ChiefPeerRow) =>
    go(
      logistChatHref(
        row.channelId !== null ? { channelId: row.channelId } : { by: "peer", kind: row.peer.kind, id: row.peer.peerId },
        order,
      ),
    );
  const pickDispatcher = (peer: DispatcherPeer) => {
    const row = allRows.find(isDispatcher);
    go(logistChatHref(row?.channelId != null ? { channelId: row.channelId } : { by: "peer", kind: "staff", id: peer.id }, order));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={peers.isPending && !dispatcher}
          aria-label="Logistga yozish"
          title="Logistga yozish"
          className="mt-1 shrink-0"
        >
          <MessageSquarePlus />
          {/* Telefonda sarlavha tor — faqat belgi. */}
          <span className="hidden sm:inline">Logistga yozish</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-2 p-2">
        {dispatcher ? (
          <div className="border-line flex flex-col gap-1 border-b pb-2">
            <p className="text-ink-faint px-2 text-meta font-medium">Zakazni bergan logist</p>
            <button
              type="button"
              onClick={() => pickDispatcher(dispatcher)}
              className="bg-brand-soft hover:bg-subtle focus-visible:ring-brand/40 flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2 disabled:opacity-60"
            >
              <InitialsAvatar name={dispatcher.fullName} personId={dispatcher.id} size="md" />
              <span className="text-ink min-w-0 flex-1 truncate text-dense font-semibold" data-no-translit>
                {dispatcher.fullName || "Logist"}
              </span>
              <MessageSquarePlus className="text-brand size-4 shrink-0" aria-hidden />
            </button>
            <p className="text-ink-faint px-2 pt-1 text-meta font-medium">Boshqa logist</p>
          </div>
        ) : null}
        <SearchInput value={search} onChange={setSearch} placeholder="Logist yoki filial" autoFocusShortcut={false} />
        {peers.isPending ? (
          <Skeleton className="h-24 rounded-lg" />
        ) : rows.length === 0 ? (
          <p className="text-ink-muted px-2 py-4 text-center text-dense">Logist topilmadi</p>
        ) : (
          <ul className="scrollbar-thin flex max-h-72 flex-col gap-0.5 overflow-y-auto">
            {rows.map((row) => (
              <PeerPickRow
                key={row.key}
                row={row}
                pending={false}
                disabled={false}
                onPick={pick}
                className="rounded-lg px-2"
              />
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
