"use client";

import { LoaderCircle, MessageCircle } from "lucide-react";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { cn } from "@/lib/utils";

import { hasConversation, peerScopeText, presenceLabel } from "../chief-chat";
import type { ChiefPeerRow } from "../chief-chat";
import { PresenceText, WithOnlineDot } from "./peer-presence";

/**
 * Suhbatdosh tanlash qatori — «Yangi chat» paneli, qidiruvdagi «Yangi chat
 * boshlash» va zakazdagi «Logistga yozish» da bir xil ko'rinadi. Yozishmasi
 * bor suhbatdosh «Chat bor» belgisi bilan — tanlansa o'sha chat ochiladi.
 */
export function PeerPickRow({
  row,
  pending,
  disabled,
  onPick,
  className,
}: {
  row: ChiefPeerRow;
  pending: boolean;
  disabled: boolean;
  onPick: (row: ChiefPeerRow) => void;
  className?: string;
}) {
  const scope = peerScopeText(row.peer);
  // Onlayn holat (205 A4): nuqta va matn; noma'lum — hech narsa.
  const presence = presenceLabel(row.peer.presence);
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onPick(row)}
        aria-busy={pending || undefined}
        className={cn(
          "hover:bg-subtle focus-visible:ring-brand/40 flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 disabled:opacity-60",
          className,
        )}
      >
        <WithOnlineDot online={row.peer.presence?.online ?? false}>
          <InitialsAvatar name={row.peer.fullName} personId={row.peer.peerId} src={row.peer.avatarUrl} size="md" />
        </WithOnlineDot>
        <span className="min-w-0 flex-1">
          <span className="text-ink block truncate text-dense font-semibold" data-no-translit>
            {row.peer.fullName || row.peer.roleLabel}
          </span>
          {scope || presence ? (
            <span className="text-ink-faint block truncate text-meta" title={scope || undefined}>
              {scope ? <span data-no-translit>{scope}</span> : null}
              {scope && presence ? " · " : null}
              <PresenceText presence={row.peer.presence} />
            </span>
          ) : null}
        </span>
        {pending ? (
          <LoaderCircle className="text-ink-faint size-4 shrink-0 animate-spin" aria-hidden />
        ) : hasConversation(row) ? (
          <span className="text-ink-faint inline-flex shrink-0 items-center gap-1 text-fine">
            <MessageCircle className="size-3.5" aria-hidden />
            Chat bor
          </span>
        ) : null}
      </button>
    </li>
  );
}
