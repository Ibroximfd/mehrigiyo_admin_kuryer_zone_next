"use client";

import {
  Copy,
  Ellipsis,
  Forward,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Reply,
  Star,
  StarOff,
  Trash,
  type LucideIcon,
} from "lucide-react";
import { useRef } from "react";
import type { ComponentProps, ComponentType, KeyboardEvent, ReactNode } from "react";

import { REACTION_LABELS, REACTION_TONE, ReactionIcon } from "@/components/kit/reaction-emoji";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { hasMenuItems, messageMenuEntries } from "@/lib/chat-message-menu";
import type { ChatMessageMenu, MessageMenuAction } from "@/lib/chat-message-menu";
import { REACTIONS } from "@/lib/chat-reactions";
import type { ReactionKind } from "@/lib/chat-reactions";
import { cn } from "@/lib/utils";

/** Menyu bandini bosganda bajariladigan amal — chat o'zi beradi (xodimlar / kuryer). */
export type ChatMenuHandlers = Partial<Record<MessageMenuAction, () => void>>;

/** Menyu modeli: qaysi bandlar, mening reaksiyam va amallar. */
export type ChatMenuModel = {
  menu: ChatMessageMenu;
  /** O'z xabarim — menyu o'ngga tekislanadi, «o'z xabari» izohi. */
  mine: boolean;
  /** Men qo'ygan reaksiya; yo'q — `null`. */
  current: ReactionKind | null;
  onReact?: (kind: ReactionKind) => void;
  handlers: ChatMenuHandlers;
};

const ITEM_CLASS = "focus:bg-brand-soft min-h-11 gap-3 rounded-lg px-3";
const ICON_CLASS = "text-ink-muted size-4.5";
const CONTENT_CLASS = "w-75 rounded-2xl p-1.5";

const ACTION_ICONS: Record<MessageMenuAction, LucideIcon> = {
  reply: Reply,
  copy: Copy,
  forward: Forward,
  pin: Pin,
  unpin: PinOff,
  favoriteAdd: Star,
  favoriteRemove: StarOff,
  unreadFrom: MessageSquare,
  edit: Pencil,
  delete: Trash,
};

type ItemProps = {
  className?: string;
  variant?: "default" | "destructive";
  onSelect?: (event: Event) => void;
  role?: string;
  "aria-checked"?: boolean;
  "aria-label"?: string;
  title?: string;
  children?: ReactNode;
};

/** Ikkala menyu turi uchun bir xil bandlar — faqat Radix primitivi farq qiladi. */
type MenuKit = {
  Group: ComponentType<ComponentProps<"div">>;
  Item: ComponentType<ItemProps>;
  Shortcut: ComponentType<ComponentProps<"span">>;
};

const DROPDOWN_KIT: MenuKit = { Group: DropdownMenuGroup, Item: DropdownMenuItem, Shortcut: DropdownMenuShortcut };
const CONTEXT_KIT: MenuKit = { Group: ContextMenuGroup, Item: ContextMenuItem, Shortcut: ContextMenuShortcut };

/**
 * Menyu yopilgach bajariladigan amal (oyna ochadigan bandlar): fokus menyudan
 * oynaga to'g'ri o'tsin — `onCloseAutoFocus` da chaqiriladi.
 */
function useAfterClose() {
  const pending = useRef<(() => void) | null>(null);
  return {
    defer: (run: () => void) => {
      pending.current = run;
    },
    onCloseAutoFocus: (event: Event) => {
      const run = pending.current;
      if (!run) return;
      pending.current = null;
      event.preventDefault();
      run();
    },
  };
}

/** Maketdagi «Ctrl+C» — menyu ochiq turganda matn nusxalanadi va menyu yopiladi. */
function copyShortcut(model: ChatMenuModel, close: () => void) {
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (!model.menu.copy || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "c") return;
    event.preventDefault();
    model.handlers.copy?.();
    close();
  };
}

/**
 * Menyu mazmuni: reaksiyalar qatori, keyin bandlar (`messageMenuEntries`).
 * «…» menyusi va o'ng tugma menyusi aynan shuni chizadi.
 */
function MessageMenuList({
  kit,
  model,
  defer,
}: {
  kit: MenuKit;
  model: ChatMenuModel;
  defer: (run: () => void) => void;
}) {
  const { Group, Item, Shortcut } = kit;
  return (
    <>
      {model.menu.reactions ? (
        <Group aria-label="Reaksiyalar" className="border-line mb-1 flex justify-between border-b px-1.5 pt-1 pb-2">
          {REACTIONS.map((kind) => {
            const selected = model.current === kind;
            return (
              <Item
                key={kind}
                role="menuitemcheckbox"
                aria-checked={selected}
                aria-label={REACTION_LABELS[kind]}
                title={REACTION_LABELS[kind]}
                onSelect={() => model.onReact?.(kind)}
                className={cn(
                  "size-11 justify-center rounded-full p-0",
                  selected ? cn(REACTION_TONE[kind].soft, REACTION_TONE[kind].focusSoft) : "focus:bg-subtle",
                )}
              >
                <ReactionIcon kind={kind} className="size-6" />
              </Item>
            );
          })}
        </Group>
      ) : null}

      {messageMenuEntries(model.menu, model.mine).map((entry) => {
        const Icon = ACTION_ICONS[entry.action];
        const run = model.handlers[entry.action];
        return (
          <Item
            key={entry.action}
            variant={entry.destructive ? "destructive" : "default"}
            className={ITEM_CLASS}
            onSelect={() => {
              if (!run) return;
              if (entry.deferred) defer(run);
              else run();
            }}
          >
            <Icon className={entry.destructive ? "size-4.5" : ICON_CLASS} aria-hidden />
            <span className="flex-1">{entry.label}</span>
            {entry.hint ? <Shortcut className="text-ink-faint tracking-normal">{entry.hint}</Shortcut> : null}
          </Item>
        );
      })}
    </>
  );
}

/**
 * Xabar ustidagi tezkor amallar va «…» menyusi (`MessageActions.dc.html` A).
 *
 * Panel: «Reaksiya qo'yish» (yoqdi), «Javob berish», «Boshqa amallar». U
 * sichqoncha kelganda yoki klaviatura fokusi xabarga tushganda chiqadi
 * (`group/message`), menyu ochiq turganda yopilmaydi. Ko'rsatiladigan band
 * bo'lmasa — hech narsa.
 */
export function ChatMessageToolbar({
  model,
  open,
  onOpenChange,
  className,
}: {
  model: ChatMenuModel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}) {
  const afterClose = useAfterClose();
  if (!hasMenuItems(model.menu)) return null;
  const { menu } = model;

  return (
    <div
      role="toolbar"
      aria-label="Tezkor amallar"
      className={cn(
        "border-line bg-subtle elev-2 z-10 flex gap-0.5 rounded-xl border p-1",
        "transition-opacity duration-(--dur-micro) motion-reduce:transition-none",
        // Yashirin panel ostidagi pufakni bosishga xalaqit bermaydi. Sensorli ekranda
        // (telefon, planshet) sichqoncha kelmaydi — panel doim ko'rinadi (`chat-row-menu` dagidek).
        open
          ? "opacity-100"
          : "pointer-events-none opacity-0 group-focus-within/message:pointer-events-auto group-focus-within/message:opacity-100 group-hover/message:pointer-events-auto group-hover/message:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:opacity-100",
        className,
      )}
    >
      {menu.reactions ? (
        <ToolbarButton label="Reaksiya qo'yish" pressed={model.current === "like"} onClick={() => model.onReact?.("like")}>
          <ReactionIcon kind="like" />
        </ToolbarButton>
      ) : null}
      {menu.reply ? (
        <ToolbarButton label="Javob berish" onClick={() => model.handlers.reply?.()}>
          <Reply className="size-4.5" aria-hidden />
        </ToolbarButton>
      ) : null}

      <DropdownMenu open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          <ToolbarButton label="Boshqa amallar" active={open}>
            <Ellipsis className="size-4.5" aria-hidden />
          </ToolbarButton>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align={model.mine ? "end" : "start"}
          // Menyu nomi maketdagidek — tugma yorlig'i («Boshqa amallar») emas.
          aria-label="Xabar amallari"
          aria-labelledby={undefined}
          className={CONTENT_CLASS}
          onKeyDown={copyShortcut(model, () => onOpenChange(false))}
          onCloseAutoFocus={afterClose.onCloseAutoFocus}
        >
          <MessageMenuList kit={DROPDOWN_KIT} model={model} defer={afterClose.defer} />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * O'ng tugma (sensorli ekranda — uzoq bosish) bilan o'sha «…» menyusi,
 * Telegram'dagidek kursor yonida (egasi, 2026-12-11 §16a). `children` —
 * pufak ustuni; menyu bo'lmasa (yuborilayotgan, tizim xabari) brauzer menyusi
 * qoladi.
 */
export function ChatMessageContextMenu({
  model,
  disabled = false,
  onOpenChange,
  children,
}: {
  model: ChatMenuModel;
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const afterClose = useAfterClose();
  if (disabled || !hasMenuItems(model.menu)) return <>{children}</>;

  return (
    <ContextMenu onOpenChange={onOpenChange}>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent
        aria-label="Xabar amallari"
        className={CONTENT_CLASS}
        onKeyDown={copyShortcut(model, () => {
          // ContextMenu ildizida `open` boshqarilmaydi — Esc bilan yopiladi (Radix shu tugmani tinglaydi).
          document.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        })}
        onCloseAutoFocus={afterClose.onCloseAutoFocus}
      >
        <MessageMenuList kit={CONTEXT_KIT} model={model} defer={afterClose.defer} />
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** Paneldagi 36px tugma (`MessageActions.dc.html`); faqat belgi — yorliq `aria-label` da. */
function ToolbarButton({
  label,
  pressed,
  active = false,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { label: string; pressed?: boolean; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      {...props}
      className={cn(
        "flex size-9 items-center justify-center rounded-md outline-none",
        "focus-visible:ring-brand/45 transition-colors duration-(--dur-micro) focus-visible:ring-2 motion-reduce:transition-none",
        active || pressed ? "bg-brand-soft text-brand" : "text-ink-muted hover:bg-line/60 hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}
