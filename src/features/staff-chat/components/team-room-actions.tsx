"use client";

import { Bell, BellOff, UsersRound } from "lucide-react";
import { useState } from "react";

import type { StaffChannel } from "../types";
import { useMuteTeam } from "../use-team-chat";
import { TeamMembersSheet } from "./team-members-sheet";

const BUTTON =
  "text-ink-muted hover:bg-subtle hover:text-ink focus-visible:ring-brand/40 shrink-0 rounded-lg p-2 outline-none transition-colors focus-visible:ring-2 disabled:opacity-60";

/** Kuryerlar guruhi sarlavhasidagi tugmalar: ovozni o'chirish / yoqish va a'zolar ro'yxati. */
export function TeamRoomActions({ channel }: { channel: StaffChannel }) {
  const [membersOpen, setMembersOpen] = useState(false);
  const mute = useMuteTeam();
  const { muted } = channel.state;
  const muteLabel = muted ? "Ovozni yoqish" : "Ovozni o'chirish";

  return (
    <>
      <button
        type="button"
        aria-label={muteLabel}
        title={muteLabel}
        aria-pressed={muted}
        disabled={mute.isPending}
        onClick={() => mute.mutate({ channelId: channel.id, muted: !muted })}
        className={BUTTON}
      >
        {muted ? <BellOff className="size-4" /> : <Bell className="size-4" />}
      </button>
      <button
        type="button"
        aria-label="Guruh a'zolari"
        title="Guruh a'zolari"
        onClick={() => setMembersOpen(true)}
        className={BUTTON}
      >
        <UsersRound className="size-4" />
      </button>
      <TeamMembersSheet open={membersOpen} onOpenChange={setMembersOpen} />
    </>
  );
}
