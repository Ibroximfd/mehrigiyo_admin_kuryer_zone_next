"use client";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import type { MessageReaction, ReactionKind } from "../reactions";

/** Reaksiya nomi — tugma yorlig'i va «kim qo'ydi» sarlavhasi (logist saytidagi bilan bir xil). */
export const REACTION_LABELS: Record<ReactionKind, string> = {
  like: "Yoqdi",
  love: "Zo'r",
  laugh: "Kulgili",
  wow: "Hayratda",
  done: "Bajarildi",
};

/**
 * Har reaksiyaning o'z rangi: yoqdi — brend, zo'r — qizil, kulgili/hayratda —
 * sariq, bajarildi — yashil. `stroke` va `focusSoft` — menyu bandi uchun:
 * band fokusda matn va fon rangini o'ziniki bilan almashtiradi, belgi esa
 * o'z rangida qolishi kerak.
 */
export const REACTION_TONE: Record<ReactionKind, { ink: string; soft: string; focusSoft: string; stroke: string }> = {
  like: { ink: "text-brand", soft: "bg-brand-soft", focusSoft: "focus:bg-brand-soft", stroke: "stroke-brand" },
  love: { ink: "text-danger", soft: "bg-danger-soft", focusSoft: "focus:bg-danger-soft", stroke: "stroke-danger" },
  laugh: { ink: "text-warn", soft: "bg-warn-soft", focusSoft: "focus:bg-warn-soft", stroke: "stroke-warn" },
  wow: { ink: "text-warn", soft: "bg-warn-soft", focusSoft: "focus:bg-warn-soft", stroke: "stroke-warn" },
  done: { ink: "text-ok", soft: "bg-ok-soft", focusSoft: "focus:bg-ok-soft", stroke: "stroke-ok" },
};

/*
 * Chiziqli belgilar — emoji emas (hujjat 157 brifi). Shakllar maketdagidek;
 * lucide'da «hayratda» yuzi yo'q, shuning uchun beshalasi bir joyda.
 */
function ReactionShape({ kind }: { kind: ReactionKind }) {
  switch (kind) {
    case "like":
      return (
        <>
          <path d="M7 10v12" />
          <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
        </>
      );
    case "love":
      return (
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      );
    case "laugh":
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M7 13a5 5 0 0 0 10 0z" />
          <path d="M9 9h.01M15 9h.01" />
        </>
      );
    case "wow":
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="15" r="2" />
          <path d="M9 9h.01M15 9h.01" />
        </>
      );
    case "done":
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="m8 12 3 3 5-6" />
        </>
      );
  }
}

export function ReactionIcon({ kind, className }: { kind: ReactionKind; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-4.5 shrink-0", className)}
    >
      <ReactionShape kind={kind} />
    </svg>
  );
}

/**
 * Pufak ichidagi reaksiyalar (`MessageActions.dc.html` B): belgi + son,
 * o'zim qo'ygani ajratilgan. Bosilsa almashadi (bir xodim — bitta reaksiya),
 * ustiga kelinsa yoki fokusda — kim qo'ygani (avatar + ism). Tartib —
 * serverniki (ko'pi birinchi).
 *
 * `onToggle` berilmasa (imkoniyat yo'q yoki xabar o'chirilgan) — faqat ko'rinadi.
 */
export function MessageReactions({
  reactions,
  mine,
  onToggle,
  className,
}: {
  reactions: readonly MessageReaction[];
  /** O'z xabarim — pufak brend rangida, belgilar ham shunga moslanadi. */
  mine: boolean;
  onToggle?: (kind: ReactionKind) => void;
  className?: string;
}) {
  if (reactions.length === 0) return null;
  return (
    <ul aria-label="Reaksiyalar" className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {reactions.map((reaction) => (
        <li key={reaction.reaction}>
          <ReactionPill reaction={reaction} mine={mine} onToggle={onToggle} />
        </li>
      ))}
    </ul>
  );
}

function ReactionPill({
  reaction,
  mine,
  onToggle,
}: {
  reaction: MessageReaction;
  mine: boolean;
  onToggle?: (kind: ReactionKind) => void;
}) {
  const label = REACTION_LABELS[reaction.reaction];
  const tone = REACTION_TONE[reaction.reaction];
  const classes = cn(
    "inline-flex h-6.5 items-center gap-1.5 rounded-full px-2.5 text-meta font-bold tabular",
    "transition-colors duration-(--dur-micro) motion-reduce:transition-none",
    // Brend pufak ustida reaksiya rangi o'qilmaydi — pufak matni rangida.
    mine ? "bg-brand-ink/14 text-brand-ink" : cn(tone.soft, tone.ink),
    reaction.mine && (mine ? "ring-brand-ink/60 ring-1" : "ring-1 ring-current"),
  );
  const content = (
    <>
      <ReactionIcon kind={reaction.reaction} className="size-3.5" />
      {reaction.count}
    </>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {onToggle ? (
          <button
            type="button"
            aria-label={`${label}: ${reaction.count}`}
            aria-pressed={reaction.mine}
            onClick={() => onToggle(reaction.reaction)}
            className={cn(
              classes,
              "focus-visible:ring-brand/45 outline-none focus-visible:ring-2",
              mine ? "hover:bg-brand-ink/20" : "hover:brightness-95",
            )}
          >
            {content}
          </button>
        ) : (
          <span tabIndex={0} aria-label={`${label}: ${reaction.count}`} className={classes}>
            {content}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-60 flex-col items-start gap-1.5 py-2">
        <ReactedBy reaction={reaction} label={label} />
      </TooltipContent>
    </Tooltip>
  );
}

/** Kim qo'ygani — server ko'pi bilan 10 kishini beradi, qolgani «va yana N kishi». */
function ReactedBy({ reaction, label }: { reaction: MessageReaction; label: string }) {
  const hidden = reaction.count - reaction.users.length;
  return (
    <>
      <span className="font-semibold">{label}</span>
      {reaction.users.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {reaction.users.map((user) => (
            <li key={user.seatId} className="flex items-center gap-1.5">
              <InitialsAvatar name={user.fullName} personId={user.seatId} src={user.avatarUrl} size="xs" />
              <span className="truncate" data-no-translit>
                {user.fullName}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {hidden > 0 ? <span className="opacity-80">{`va yana ${hidden} kishi`}</span> : null}
    </>
  );
}
