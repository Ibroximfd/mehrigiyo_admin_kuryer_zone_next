"use client";

import { Smile } from "lucide-react";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  parseRecentEmojis,
  pushRecentEmoji,
  RECENT_EMOJI_KEY,
  serializeRecentEmojis,
  STAFF_EMOJIS,
} from "@/features/staff-chat/emoji";
import { useStoredValue } from "@/hooks/use-stored-value";
import { cn } from "@/lib/utils";

/**
 * Yozish maydonidagi emoji tugmasi (hujjat 179 L3): bosilganda panel,
 * tanlangan emoji kursor joyiga qo'yiladi. Tepada oxirgi ishlatilganlar.
 */
export function EmojiPicker({ onPick, disabled = false }: { onPick: (emoji: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useStoredValue(RECENT_EMOJI_KEY, parseRecentEmojis, serializeRecentEmojis);

  const pick = (emoji: string) => {
    setRecent(pushRecentEmoji(recent, emoji));
    onPick(emoji);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Emoji qo'yish"
          title="Emoji qo'yish"
          disabled={disabled}
          className={cn(
            "text-ink-muted hover:bg-subtle hover:text-ink shrink-0 rounded-lg p-2.5 transition-colors disabled:opacity-50",
            open && "bg-subtle text-ink",
          )}
        >
          <Smile className="size-5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        className="w-72 p-2"
        // Fokus maydonda qoladi — emoji qo'yilgach yozish davom etadi.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {recent.length > 0 ? (
          <>
            <p className="text-ink-faint px-1 pb-1 text-meta font-medium">Oxirgi ishlatilganlar</p>
            <EmojiGrid emojis={recent} onPick={pick} />
            <div className="border-line my-2 border-t" />
          </>
        ) : null}
        <EmojiGrid emojis={STAFF_EMOJIS} onPick={pick} />
      </PopoverContent>
    </Popover>
  );
}

function EmojiGrid({ emojis, onPick }: { emojis: readonly string[]; onPick: (emoji: string) => void }) {
  return (
    <div className="grid grid-cols-8 gap-0.5" data-no-translit>
      {emojis.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onPick(emoji)}
          className="hover:bg-subtle focus-visible:ring-brand/40 grid size-8 place-items-center rounded-md text-title outline-none transition-colors focus-visible:ring-2"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
