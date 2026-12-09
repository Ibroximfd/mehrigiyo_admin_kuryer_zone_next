"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessagesSquare, ServerCog, SquarePen } from "lucide-react";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useMemo, useState } from "react";

import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useChiefMe } from "@/features/chief/use-chief-me";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { isEndpointMissing } from "@/lib/api-availability";
import { queryKeys } from "@/lib/query-keys";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { fetchChatPeers, fetchStaffChannel } from "../api";
import type { MessagesData } from "../cache";
import { chiefPeerRows, conversationRows, filterPeerRows, newChatMatches, staffPeerOf } from "../chief-chat";
import type { ChatPeer, ChiefPeerRow } from "../chief-chat";
import {
  directTargetParam,
  draftChannelId,
  findTargetRow,
  isDraftTargetFor,
  parseDirectTarget,
  peerTarget,
  withPeerConversation,
} from "../direct-draft";
import type { DirectTarget } from "../direct-draft";
import { isChatUnavailable, staffChatErrorMessage } from "../error-hints";
import type { StaffChannel } from "../types";
import { useTeamChannel } from "../use-team-chat";
import { moveComposerText } from "../use-direct-draft";
import type { DraftOpened } from "../use-direct-draft";
import { ChatPeerList } from "./chat-peer-list";
import { ChatRoom } from "./chat-room";
import { DraftChatRoom } from "./draft-chat-room";
import { NewChatPanel } from "./new-chat-panel";
import { TeamChannelSlot } from "./team-channel-row";
import { TeamRoomActions } from "./team-room-actions";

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

/**
 * Onlayn holat yangilanishi (205 A4): soket toza yopilmasa `staff_presence(false)`
 * kelmaydi — server 120 s dan keyin faqat `peers/` da «oflayn» beradi. Chat
 * ekrani ochiq turganda ro'yxat shu oraliqda (va tabga qaytganda — global
 * `refetchOnWindowFocus`) qayta so'raladi.
 */
export const PEERS_PRESENCE_REFRESH_MS = 60_000;

/**
 * Chat (hujjat 179 §F.2, 228): chapda kuryerlar guruhi va logistlar, o'ngda xona.
 * Telefonda bittadan: ro'yxat yoki ochiq suhbat. Holat URLda: `?channel=`;
 * zakaz tafsilotidagi «Logistga yozish» — `&attach=&attach_no=` (karta
 * birinchi xabarga). Lichkasi yo'q logistga — `?to=staff:12` (205 A1.3):
 * kanal ochilmaydi, qoralama xona; kanal birinchi xabar bilan yaratiladi.
 * Xodimlar guruhi, zakaz, lid muhokamalari bosh kuryerda yo'q.
 */
export function ChatScreen() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const online = useOnlineStatus();
  const [search, setSearch] = useState("");
  // «Yangi chat» — ro'yxat o'rnida hamma logistlar (Telegram'dagi kontaktlar kabi).
  const [composing, setComposing] = useState(false);
  const [params, setParams] = useQueryStates({
    channel: parseAsInteger,
    to: parseAsString,
    attach: parseAsString,
    attach_no: parseAsString,
  });
  const channelId = params.channel;

  const peers = useQuery({
    queryKey: queryKeys.staffChatPeers,
    queryFn: ({ signal }) => fetchChatPeers(null, signal),
    staleTime: 30_000,
    retry: (count, error) => !isChatUnavailable(error) && count < 2,
    // 205 A4: «Faol edi …» eskirmasin — ekran ochiq turganda.
    refetchInterval: (query) => (isChatUnavailable(query.state.error) ? false : PEERS_PRESENCE_REFRESH_MS),
  });

  // O'z hubimiz logistlari tepada (192 §2.3); `chief/me` ChiefGate'da allaqachon keshda.
  const ownFilialId = useChiefMe().me?.filial?.id ?? null;
  const allRows = useMemo(() => chiefPeerRows(peers.data ?? [], [], ownFilialId), [peers.data, ownFilialId]);
  // Ro'yxatda faqat yozishmalar (egasi, 2026-12-06); ochiq bo'sh lichka birinchi xabargacha qoladi.
  const conversations = useMemo(() => conversationRows(allRows, channelId), [allRows, channelId]);
  const rows = useMemo(() => filterPeerRows(conversations, search), [conversations, search]);
  const suggestions = useMemo(() => newChatMatches(allRows, conversations, search), [allRows, conversations, search]);
  const activeRow = channelId === null ? null : (allRows.find((row) => row.channelId === channelId) ?? null);

  // Kuryerlar guruhi (228) — kanal javobi tayyor, alohida so'ralmaydi.
  const teamChat = useTeamChannel();
  const openTeam = channelId !== null && teamChat.channel?.id === channelId ? teamChat.channel : null;

  const channel = useQuery({
    queryKey: queryKeys.staffChatChannel(channelId ?? 0),
    queryFn: ({ signal }) => fetchStaffChannel(channelId ?? 0, signal),
    enabled: channelId !== null && openTeam === null,
    staleTime: 30_000,
    retry: (count, error) => !isChatUnavailable(error) && count < 2,
  });

  /*
   * 205 A1.3: lichkasi yo'q logistga yozish — `?to=`. Kanal OCHILMAYDI: lichka
   * bor bo'lsa (`peers/` da) o'shanga o'tiladi, bo'lmasa qoralama xona.
   */
  const draftTarget = useMemo(() => {
    const parsed = parseDirectTarget(params.to);
    return parsed && isDraftTargetFor(parsed, "staff") ? parsed : null;
  }, [params.to]);
  const drafting = draftTarget !== null && channelId === null;
  const draftRow = draftTarget ? findTargetRow(allRows, draftTarget) : null;
  /** Qoralamadan yozish boshlangan — navbat tugaguncha xona almashmaydi (`onOpened` o'zi o'tkazadi). */
  const [startedDraft, setStartedDraft] = useState<string | null>(null);

  useEffect(() => {
    // Buzuq qiymat yoki logist bo'lmagan suhbatdosh — parametr olib tashlanadi.
    if (params.to !== null && draftTarget === null) void setParams({ to: null });
  }, [params.to, draftTarget, setParams]);

  useEffect(() => {
    if (!drafting || !draftTarget || draftRow?.channelId == null || startedDraft === params.to) return;
    // Lichka bor (yoki suhbatdosh hozirgina birinchi yozdi) — o'sha ochiladi; zakaz
    // kartasi (`attach`) unga o'tadi, qoralama maydonida yozilib turgan matn ham.
    moveComposerText(draftChannelId(draftTarget), draftRow.channelId);
    void setParams({ channel: draftRow.channelId, to: null });
  }, [drafting, draftTarget, draftRow?.channelId, startedDraft, params.to, setParams]);

  /** Qoralamadan kanal ochildi: kanal, lenta va ro'yxat keshi — keyin haqiqiy xona. */
  const onDraftOpened = (target: DirectTarget, opened: DraftOpened, mounted: boolean, peer: ChatPeer | null) => {
    const channel: StaffChannel = {
      ...opened.channel,
      peer: opened.channel.peer ?? (peer ? staffPeerOf(peer) : null),
    };
    queryClient.setQueryData(queryKeys.staffChatChannel(channel.id), channel);
    const messagesKey = queryKeys.staffChatMessages(channel.id);
    if (!queryClient.getQueryData<MessagesData>(messagesKey)) {
      // Xona darhol chizilsin: yuborilganlar birinchi sahifa, tarix keyin serverdan.
      queryClient.setQueryData<MessagesData>(messagesKey, {
        pages: [{ messages: opened.messages, hasMore: false, oldestId: null }],
        pageParams: [null],
      });
    }
    void queryClient.invalidateQueries({ queryKey: messagesKey });
    const last = opened.messages.at(-1);
    if (last) {
      queryClient.setQueryData<ChatPeer[]>(queryKeys.staffChatPeers, (current) =>
        current ? withPeerConversation(current, target, channel.id, last) : current,
      );
    }
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffChatPeers });
    if (mounted) void setParams({ channel: channel.id, to: null, attach: null, attach_no: null });
  };

  /** Lichka bor — o'sha; yo'q — qoralama xona (205 A1.3), kanal shu bosishda emas, birinchi xabar bilan. */
  const select = (row: ChiefPeerRow) => {
    setComposing(false);
    setSearch("");
    if (row.channelId !== null) {
      void setParams({ channel: row.channelId, to: null });
      return;
    }
    void setParams({ channel: null, to: directTargetParam(peerTarget(row.peer)), attach: null, attach_no: null });
  };

  const selectTeam = (team: StaffChannel) => {
    setComposing(false);
    void setParams({ channel: team.id, to: null, attach: null, attach_no: null });
  };

  const closeRoom = () => void setParams({ channel: null, to: null, attach: null, attach_no: null });

  // Kanal javobida suhbatdosh bo'lmasa (eski server) — ro'yxatdagisidan.
  const active: StaffChannel | null =
    channelId === null || openTeam
      ? openTeam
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
  const roomOpen = channelId !== null || drafting;

  return (
    <div className="flex h-full min-h-0">
      <aside
        className={cn(
          "border-line bg-surface h-full w-full flex-col md:flex md:w-85 md:shrink-0 md:border-r",
          roomOpen ? "hidden" : "flex",
        )}
      >
        {composing ? (
          <NewChatPanel
            rows={allRows}
            ownFilialId={ownFilialId}
            state={listState}
            errorText={peers.isError ? staffChatErrorMessage(peers.error, "Logistlar ro'yxatini yuklab bo'lmadi") : null}
            pendingKey={null}
            onPick={select}
            onBack={() => setComposing(false)}
            onRetry={() => void peers.refetch()}
          />
        ) : (
          <ChatPeerList
            rows={rows}
            suggestions={suggestions}
            total={conversations.length}
            ownFilialId={ownFilialId}
            state={listState}
            errorText={peers.isError ? staffChatErrorMessage(peers.error, "Logistlar ro'yxatini yuklab bo'lmadi") : null}
            offline={!online}
            search={search}
            onSearchChange={setSearch}
            activeChannelId={channelId}
            pendingKey={null}
            onSelect={select}
            onRetry={() => void peers.refetch()}
            onCompose={() => setComposing(true)}
            isRefreshing={peers.isRefetching}
            pinned={
              <TeamChannelSlot
                channel={teamChat.channel}
                state={teamChat.state}
                active={openTeam !== null}
                onSelect={selectTeam}
                onRetry={() => void teamChat.refetch()}
              />
            }
          />
        )}
      </aside>

      <section className={cn("h-full min-w-0 flex-1 flex-col", roomOpen ? "flex" : "hidden md:flex")}>
        {active ? (
          <ChatRoom
            // Kanal almashganda xona qaytadan quriladi.
            key={active.id}
            channel={active}
            peers={peers.data ?? []}
            peerInactive={!openTeam && channel.data?.peer?.isActive === false}
            headerActions={openTeam ? <TeamRoomActions channel={openTeam} /> : null}
            contextOrder={contextOrder}
            onContextConsumed={() => void setParams({ attach: null, attach_no: null })}
            onBack={closeRoom}
            onOpenOrder={(orderId) => router.push(ROUTES.orderDetail(orderId))}
          />
        ) : drafting && draftTarget ? (
          // `peers/` hali kelmagan — lichka bor-yo'qligi noma'lum, qoralama ochilmaydi.
          peers.isPending ? (
            <RoomSkeleton />
          ) : (
            <DraftChatRoom
              key={params.to}
              target={draftTarget}
              peer={draftRow?.peer ?? null}
              contextOrder={contextOrder}
              onContextConsumed={() => void setParams({ attach: null, attach_no: null })}
              onStarted={() => setStartedDraft(params.to)}
              onBack={closeRoom}
              onOpened={(opened, context) => onDraftOpened(draftTarget, opened, context.mounted, draftRow?.peer ?? null)}
              onOpenOrder={(orderId) => router.push(ROUTES.orderDetail(orderId))}
            />
          )
        ) : channelId !== null && channel.isError ? (
          <ErrorView
            message={staffChatErrorMessage(channel.error, "Chatni yuklab bo'lmadi")}
            onRetry={isChatUnavailable(channel.error) ? undefined : () => void channel.refetch()}
            className="h-full"
          />
        ) : channelId !== null ? (
          <RoomSkeleton />
        ) : (
          <EmptyView
            Icon={MessagesSquare}
            title="Chatni tanlang yoki yangisini boshlang"
            description="Zakaz bo'yicha savol bo'lsa, zakaz oynasidagi «Logistga yozish» tugmasi zakaz kartasini xabarga biriktiradi."
            action={
              <Button variant="outline" onClick={() => setComposing(true)} disabled={listState !== "ready"}>
                <SquarePen />
                Yangi chat
              </Button>
            }
            className="h-full"
          />
        )}
      </section>
    </div>
  );
}

/** Xona ochilmoqda — xona shaklidagi skelet. */
function RoomSkeleton() {
  return (
    <div className="space-y-3 p-4" aria-hidden>
      <Skeleton className="h-12 rounded-xl" />
      <Skeleton className="h-10 w-3/5 rounded-2xl" />
      <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
      <Skeleton className="h-10 w-1/2 rounded-2xl" />
    </div>
  );
}
