"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessagesSquare, ServerCog } from "lucide-react";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Skeleton } from "@/components/ui/skeleton";
import { useChiefMe } from "@/features/chief/use-chief-me";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { ApiError } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { queryKeys } from "@/lib/query-keys";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { fetchChatPeers, fetchStaffChannel, openDirectChannel } from "../api";
import { chiefPeerRows, filterPeerRows, staffPeerOf } from "../chief-chat";
import type { ChatPeer, ChiefPeerRow } from "../chief-chat";
import { staffChatErrorMessage } from "../error-hints";
import type { StaffChannel } from "../types";
import { ChatPeerList } from "./chat-peer-list";
import { ChatRoom } from "./chat-room";

/** Ro'yxatdagi suhbatdoshdan — kanal javobi kelguncha xona sarlavhasi uchun. */
function channelFromPeer(peer: ChatPeer, channelId: number): StaffChannel {
  return {
    id: channelId,
    kind: "direct",
    title: peer.fullName,
    peer: staffPeerOf(peer),
    unread: peer.channel?.unread ?? 0,
    lastMessage: null,
    state: {
      pinned: peer.channel?.pinned ?? false,
      muted: peer.channel?.muted ?? false,
      hidden: false,
      markedUnread: false,
    },
    canWrite: peer.channel?.canWrite ?? true,
    writeBlock: null,
    directPair: "logist_chief",
  };
}

/** Endpoint yo'q yoki rolga yopiq — qayta urinish foydasiz. */
function isPermanent(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 403);
}

/**
 * Logistlar bilan chat (hujjat 179 §F.2): chapda logistlar, o'ngda lichka.
 * Telefonda bittadan: ro'yxat yoki ochiq suhbat. Holat URLda: `?channel=`;
 * zakaz tafsilotidagi «Logistga yozish» — `&attach=&attach_no=` (karta
 * birinchi xabarga). Guruh, zakaz, lid muhokamalari bosh kuryerda yo'q.
 */
export function ChatScreen() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const online = useOnlineStatus();
  const [search, setSearch] = useState("");
  const [params, setParams] = useQueryStates({
    channel: parseAsInteger,
    attach: parseAsString,
    attach_no: parseAsString,
  });
  const channelId = params.channel;

  const peers = useQuery({
    queryKey: queryKeys.staffChatPeers,
    queryFn: ({ signal }) => fetchChatPeers(null, signal),
    staleTime: 30_000,
    retry: (count, error) => !isPermanent(error) && count < 2,
  });

  // O'z hubimiz logistlari tepada (192 §2.3); `chief/me` ChiefGate'da allaqachon keshda.
  const ownFilialId = useChiefMe().me?.filial?.id ?? null;
  const allRows = useMemo(() => chiefPeerRows(peers.data ?? [], [], ownFilialId), [peers.data, ownFilialId]);
  const rows = useMemo(() => filterPeerRows(allRows, search), [allRows, search]);
  const activeRow = channelId === null ? null : (allRows.find((row) => row.channelId === channelId) ?? null);

  const channel = useQuery({
    queryKey: queryKeys.staffChatChannel(channelId ?? 0),
    queryFn: ({ signal }) => fetchStaffChannel(channelId ?? 0, signal),
    enabled: channelId !== null,
    staleTime: 30_000,
    retry: (count, error) => !isPermanent(error) && count < 2,
  });

  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const open = useMutation({
    mutationFn: (row: ChiefPeerRow) => openDirectChannel({ kind: row.peer.kind, id: row.peer.peerId }),
    onMutate: (row) => setPendingKey(row.key),
    onSuccess: (opened) => {
      queryClient.setQueryData(queryKeys.staffChatChannel(opened.id), opened);
      void queryClient.invalidateQueries({ queryKey: queryKeys.staffChatPeers });
      void setParams({ channel: opened.id });
    },
    onError: (error) => toast.error(staffChatErrorMessage(error, "Chatni ochib bo'lmadi")),
    onSettled: () => setPendingKey(null),
  });

  const select = (row: ChiefPeerRow) => {
    if (row.channelId !== null) {
      void setParams({ channel: row.channelId });
      return;
    }
    open.mutate(row);
  };

  const closeRoom = () => void setParams({ channel: null, attach: null, attach_no: null });

  // Kanal javobida suhbatdosh bo'lmasa (eski server) — ro'yxatdagisidan.
  const active: StaffChannel | null =
    channelId === null
      ? null
      : channel.data
        ? channel.data.peer || !activeRow
          ? channel.data
          : { ...channel.data, peer: staffPeerOf(activeRow.peer) }
        : activeRow
          ? channelFromPeer(activeRow.peer, channelId)
          : null;

  const contextOrder = params.attach ? { id: params.attach, orderNumber: params.attach_no ?? "" } : null;

  if (peers.isError && isEndpointMissing(peers.error)) {
    return (
      <EmptyView
        Icon={ServerCog}
        title="Chat backend'ni kutmoqda"
        description="Server yangilangach logistlar bilan yozishma shu yerda bo'ladi."
        className="h-full"
      />
    );
  }

  const listState = peers.isPending ? "loading" : peers.isError ? "error" : "ready";
  const roomOpen = channelId !== null;

  return (
    <div className="flex h-full min-h-0">
      <aside
        className={cn(
          "border-line bg-surface h-full w-full flex-col md:flex md:w-85 md:shrink-0 md:border-r",
          roomOpen ? "hidden" : "flex",
        )}
      >
        <ChatPeerList
          rows={rows}
          total={allRows.length}
          ownFilialId={ownFilialId}
          state={listState}
          errorText={peers.isError ? staffChatErrorMessage(peers.error, "Logistlar ro'yxatini yuklab bo'lmadi") : null}
          offline={!online}
          search={search}
          onSearchChange={setSearch}
          activeChannelId={channelId}
          pendingKey={pendingKey}
          onSelect={select}
          onRetry={() => void peers.refetch()}
          isRefreshing={peers.isRefetching}
        />
      </aside>

      <section className={cn("h-full min-w-0 flex-1 flex-col", roomOpen ? "flex" : "hidden md:flex")}>
        {active ? (
          <ChatRoom
            // Kanal almashganda xona qaytadan quriladi.
            key={active.id}
            channel={active}
            peers={peers.data ?? []}
            peerInactive={channel.data?.peer?.isActive === false}
            contextOrder={contextOrder}
            onContextConsumed={() => void setParams({ attach: null, attach_no: null })}
            onBack={closeRoom}
            onOpenOrder={(orderId) => router.push(ROUTES.orderDetail(orderId))}
          />
        ) : channelId !== null && channel.isError ? (
          <ErrorView
            message={staffChatErrorMessage(channel.error, "Chatni yuklab bo'lmadi")}
            onRetry={isPermanent(channel.error) ? undefined : () => void channel.refetch()}
            className="h-full"
          />
        ) : channelId !== null ? (
          <div className="space-y-3 p-4" aria-hidden>
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-10 w-3/5 rounded-2xl" />
            <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
            <Skeleton className="h-10 w-1/2 rounded-2xl" />
          </div>
        ) : (
          <EmptyView
            Icon={MessagesSquare}
            title="Logistni tanlang"
            description="Zakaz bo'yicha savol bo'lsa, zakaz oynasidagi «Logistga yozish» tugmasi zakaz kartasini xabarga biriktiradi."
            className="h-full"
          />
        )}
      </section>
    </div>
  );
}
