"use client";

import { BellOff, UsersRound } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { parseDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { listTime } from "../display";
import type { StaffChannel } from "../types";
import type { TeamChatState } from "../use-team-chat";

/**
 * Kuryerlar guruhi — chatlar ro'yxati tepasida qadalgan (hujjat 228): skelet ·
 * xato (qayta urinish) · qator. Guruh yo'q serverda hech narsa chizilmaydi.
 */
export function TeamChannelSlot({
  channel,
  state,
  active,
  onSelect,
  onRetry,
}: {
  channel: StaffChannel | null;
  state: TeamChatState;
  active: boolean;
  onSelect: (channel: StaffChannel) => void;
  onRetry: () => void;
}) {
  if (state === "hidden") return null;
  return (
    <section aria-label="Kuryerlar guruhi" className="border-line mb-1.5 border-b pb-1.5">
      {channel ? (
        <TeamChannelRow channel={channel} active={active} onSelect={onSelect} />
      ) : state === "error" ? (
        <p role="status" className="text-ink-muted flex items-center gap-2 px-2.5 py-2 text-meta">
          <span className="min-w-0 flex-1">Kuryerlar chatini yuklab bo&apos;lmadi</span>
          <button
            type="button"
            onClick={onRetry}
            className="text-brand focus-visible:ring-brand/45 shrink-0 rounded font-semibold outline-none hover:underline focus-visible:ring-2"
          >
            Qayta urinish
          </button>
        </p>
      ) : (
        <div className="flex items-center gap-3 p-2.5" aria-hidden>
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3 rounded" />
            <Skeleton className="h-3 w-1/2 rounded" />
          </div>
        </div>
      )}
    </section>
  );
}

function TeamChannelRow({
  channel,
  active,
  onSelect,
}: {
  channel: StaffChannel;
  active: boolean;
  onSelect: (channel: StaffChannel) => void;
}) {
  const last = channel.lastMessage;
  const at = parseDate(last?.at);
  const { muted } = channel.state;

  return (
    <button
      type="button"
      onClick={() => onSelect(channel)}
      aria-current={active ? "true" : undefined}
      className={cn(
        "focus-visible:ring-brand/45 flex w-full min-w-0 items-center gap-3 rounded-xl p-2.5 text-left outline-none transition-colors duration-(--dur-micro) focus-visible:ring-2",
        active ? "bg-brand-soft" : "hover:bg-subtle",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full",
          active ? "bg-brand text-brand-ink" : "bg-brand-soft text-brand",
        )}
      >
        <UsersRound className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-2">
          <span className="text-ink min-w-0 flex-1 truncate text-body font-semibold">{channel.title || "Kuryerlar"}</span>
          {at ? <span className="text-ink-faint tabular shrink-0 font-mono text-meta">{listTime(at)}</span> : null}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-ink-muted min-w-0 flex-1 truncate text-dense">
            {last ? <TeamPreview by={last.by ?? null} text={last.text} deleted={last.deleted ?? false} /> : "Hali yozishma yo'q"}
          </span>
          {muted ? <BellOff role="img" aria-label="Ovozi o'chirilgan" className="text-ink-faint size-3.5 shrink-0" /> : null}
          {channel.unread > 0 ? (
            <span
              className={cn(
                "tabular flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-meta font-bold",
                muted ? "bg-line text-ink-muted" : "bg-brand text-brand-ink",
              )}
            >
              {channel.unread > 99 ? "99+" : channel.unread}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

/** «Ali: matn»; fayl xabarida matn yo'q — «Xabar»; o'chirilgani — «Xabar o'chirildi» (§16d). */
function TeamPreview({ by, text, deleted }: { by: string | null; text: string; deleted: boolean }) {
  return (
    <>
      {by ? <span data-no-translit>{`${by}: `}</span> : null}
      {deleted ? (
        <span className="italic">Xabar o&apos;chirildi</span>
      ) : text ? (
        <span data-no-translit>{text}</span>
      ) : (
        <span>Xabar</span>
      )}
    </>
  );
}
