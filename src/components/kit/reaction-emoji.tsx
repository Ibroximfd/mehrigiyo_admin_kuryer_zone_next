import type { ReactionKind } from "@/lib/chat-reactions";
import { cn } from "@/lib/utils";

/** Reaksiya nomi — tugma yorlig'i va «kim qo'ydi» sarlavhasi (`MessageActions.dc.html`). */
export const REACTION_LABELS: Record<ReactionKind, string> = {
  like: "Yoqdi",
  love: "Zo'r",
  laugh: "Kulgili",
  wow: "Hayratda",
  done: "Bajarildi",
};

/**
 * Har reaksiyaning o'z foni: yoqdi — brend, zo'r — qizil, kulgili/hayratda —
 * sariq, bajarildi — yashil. `focusSoft` — menyu bandi fokusda o'z fonini
 * saqlasin (belgining o'zi rangli rasm, unga rang berilmaydi).
 */
export const REACTION_TONE: Record<ReactionKind, { ink: string; soft: string; focusSoft: string }> = {
  like: { ink: "text-brand", soft: "bg-brand-soft", focusSoft: "focus:bg-brand-soft" },
  love: { ink: "text-danger", soft: "bg-danger-soft", focusSoft: "focus:bg-danger-soft" },
  laugh: { ink: "text-warn", soft: "bg-warn-soft", focusSoft: "focus:bg-warn-soft" },
  wow: { ink: "text-warn", soft: "bg-warn-soft", focusSoft: "focus:bg-warn-soft" },
  done: { ink: "text-ok", soft: "bg-ok-soft", focusSoft: "focus:bg-ok-soft" },
};

/** Rasm manzili — `public/emoji/<tur>.svg`. */
export function reactionEmojiSrc(kind: ReactionKind): string {
  return `/emoji/${kind}.svg`;
}

/**
 * Rangli reaksiya belgisi (egasi, 2026-12-11: Telegram'dagidek 👍 ❤️ 😂 😮 ✅).
 *
 * Tizim emoji shrifti ishlatilmaydi: Windows va Mac da har xil chiqadi,
 * Apple rasmlari esa litsenziyasiz olinmaydi. Shuning uchun beshala belgi
 * o'zimiz chizgan SVG (`public/emoji/`) — hamma joyda bir xil. Yorliq
 * tugmaning o'zida (`aria-label`), rasm bezak.
 */
export function ReactionIcon({ kind, className }: { kind: ReactionKind; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- kichik statik SVG, optimallashtirish kerak emas
    <img
      src={reactionEmojiSrc(kind)}
      alt=""
      aria-hidden
      draggable={false}
      className={cn("size-4.5 shrink-0 select-none", className)}
    />
  );
}
