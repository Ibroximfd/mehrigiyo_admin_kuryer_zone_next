"use client";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { REACTION_LABELS, REACTION_TONE, ReactionIcon } from "@/components/kit/reaction-emoji";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { MessageReaction, ReactionKind } from "@/lib/chat-reactions";
import { cn } from "@/lib/utils";

/**
 * Pufak ichidagi reaksiyalar (`MessageActions.dc.html` B): rangli belgi + son,
 * o'zim qo'ygani ajratilgan. Bosilsa almashadi (bir xodim — bitta reaksiya),
 * ustiga kelinsa yoki fokusda — kim qo'ygani (avatar + ism; kuryer chatida
 * server ismlarni bermaydi — faqat nomi). Tartib — serverniki (ko'pi birinchi).
 *
 * `onToggle` berilmasa (imkoniyat yo'q yoki xabar o'chirilgan) — faqat ko'rinadi.
 * Xodimlar chati va kuryer chati bir xil ko'rinsin — shuning uchun umumiy.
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
    // Brend pufak ustida reaksiya foni o'qilmaydi — pufak matni rangida.
    mine ? "bg-brand-ink/14 text-brand-ink" : cn(tone.soft, tone.ink),
    reaction.mine && (mine ? "ring-brand-ink/60 ring-1" : "ring-1 ring-current"),
  );
  const content = (
    <>
      <ReactionIcon kind={reaction.reaction} className="size-4" />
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
      {hidden > 0 && reaction.users.length > 0 ? <span className="opacity-80">{`va yana ${hidden} kishi`}</span> : null}
    </>
  );
}
