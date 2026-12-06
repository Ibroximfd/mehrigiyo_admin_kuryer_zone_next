"use client";

import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, MessageSquarePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { SearchInput } from "@/components/kit/search-input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useChiefMe } from "@/features/chief/use-chief-me";
import { queryKeys } from "@/lib/query-keys";
import { ROUTES } from "@/lib/routes";

import { fetchChatPeers, openDirectChannel } from "../api";
import { chiefPeerRows, filterPeerRows, peerScopeText } from "../chief-chat";
import type { ChiefPeerRow } from "../chief-chat";
import { staffChatErrorMessage } from "../error-hints";

/** Chat havolasi: lichka va birinchi xabarga biriktiriladigan zakaz. */
export function logistChatHref(channelId: number, order: { id: string; orderNumber: string }): string {
  const query = new URLSearchParams({ channel: String(channelId), attach: order.id, attach_no: order.orderNumber });
  return `${ROUTES.chat}?${query.toString()}`;
}

/** Zakazni bergan logist (javob 192 §2.1, `dispatched_by.user_id`) — ro'yxat tepasida, bir bosishda lichka. */
export type DispatcherPeer = { id: number; fullName: string };

const DISPATCHER_KEY = "dispatcher";

/**
 * Zakaz oynasidagi «Logistga yozish» (hujjat 179 §F.2): logist tanlanadi
 * (`peers/`), lichka ochiladi va chat zakaz kartasi bilan ochiladi — karta
 * birinchi xabarga biriktiriladi. Zakazni bergan logist ma'lum bo'lsa
 * (192 §2.1) — u oldindan tanlangan qator: `POST channels/direct/
 * {peer_kind: "staff", peer_id: user_id}`; boshqasini ro'yxatdan tanlash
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
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  // 192 §2.3: hamma filial logistlari — o'z hub tepada (chat ekrani bilan bir xil).
  const ownFilialId = useChiefMe().me?.filial?.id ?? null;

  const peers = useQuery({
    queryKey: queryKeys.staffChatPeers,
    queryFn: ({ signal }) => fetchChatPeers(null, signal),
    staleTime: 30_000,
    retry: false,
  });
  if (peers.isError) return null;

  // Bergan logist tepada alohida — ro'yxatda takrorlanmaydi.
  const rows = filterPeerRows(chiefPeerRows(peers.data ?? [], [], ownFilialId), search).filter(
    (row) => !(dispatcher && row.peer.kind === "staff" && row.peer.peerId === dispatcher.id),
  );

  const openChat = async (key: string, resolve: () => Promise<number>) => {
    setPendingKey(key);
    try {
      const channelId = await resolve();
      setOpen(false);
      router.push(logistChatHref(channelId, order));
    } catch (error) {
      toast.error(staffChatErrorMessage(error, "Logist bilan chatni ochib bo'lmadi"));
    } finally {
      setPendingKey(null);
    }
  };
  const pick = (row: ChiefPeerRow) =>
    openChat(row.key, async () => row.channelId ?? (await openDirectChannel({ kind: row.peer.kind, id: row.peer.peerId })).id);
  const pickDispatcher = (peer: DispatcherPeer) =>
    openChat(DISPATCHER_KEY, async () => (await openDirectChannel({ kind: "staff", id: peer.id })).id);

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
              disabled={pendingKey !== null}
              onClick={() => void pickDispatcher(dispatcher)}
              className="bg-brand-soft hover:bg-subtle focus-visible:ring-brand/40 flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2 disabled:opacity-60"
            >
              <InitialsAvatar name={dispatcher.fullName} personId={dispatcher.id} size="md" />
              <span className="text-ink min-w-0 flex-1 truncate text-dense font-semibold" data-no-translit>
                {dispatcher.fullName || "Logist"}
              </span>
              {pendingKey === DISPATCHER_KEY ? (
                <LoaderCircle className="text-ink-faint size-4 shrink-0 animate-spin" aria-hidden />
              ) : (
                <MessageSquarePlus className="text-brand size-4 shrink-0" aria-hidden />
              )}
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
            {rows.map((row) => {
              const scope = peerScopeText(row.peer);
              return (
                <li key={row.key}>
                  <button
                    type="button"
                    disabled={pendingKey !== null}
                    onClick={() => void pick(row)}
                    className="hover:bg-subtle focus-visible:ring-brand/40 flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2 disabled:opacity-60"
                  >
                    <InitialsAvatar name={row.peer.fullName} personId={row.peer.peerId} src={row.peer.avatarUrl} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="text-ink block truncate text-dense font-semibold" data-no-translit>
                        {row.peer.fullName || row.peer.roleLabel}
                      </span>
                      {scope ? (
                        <span className="text-ink-faint block truncate text-meta" data-no-translit>
                          {scope}
                        </span>
                      ) : null}
                    </span>
                    {pendingKey === row.key ? <LoaderCircle className="text-ink-faint size-4 shrink-0 animate-spin" aria-hidden /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
