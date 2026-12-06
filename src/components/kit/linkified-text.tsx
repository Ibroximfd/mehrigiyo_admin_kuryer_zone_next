"use client";

import Link from "next/link";
import { Fragment, createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { linkify } from "@/lib/linkify";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

/**
 * Matndagi havola, telefon va buyurtma raqamlarini bosiladigan qiladi —
 * Telegram'dagi kabi. Ajratish `lib/linkify.ts` da (sof funksiya), bu yer
 * faqat chizadi:
 *
 *   url   — yangi oynada ochiladi (`noopener`), `href` faqat `http(s)`;
 *   phone — `tel:` havola; bosilganda raqam buferga ham tushadi (operator
 *           ko'pincha CRM'ga nusxalaydi, dialerga emas);
 *   order — panelning o'zida buyurtma qidiruvi (`/orders?q=…`).
 *
 * Chat kabi joylar `LinkActionsProvider` bilan bosishni o'zi ushlaydi
 * (masalan, raqam bo'yicha zakazni qidirish) — oddiy bosish shu ishlovchiga
 * boradi, Ctrl/⌘ bilan bosish esa odatdagidek yangi oynada ochadi.
 *
 * Ota element (`<p>`) o'z uslubini beradi — bu komponent faqat bo'laklarni
 * qaytaradi. Bosish hodisasi yuqoriga chiqmaydi: pufakning "javob berish"
 * yoki kartaning "ochish" bosishi ishga tushib ketmasin.
 */
/** Bosishni ushlovchilar — berilmagan bo'lak odatdagidek ishlaydi. */
export type LinkActions = {
  onOrder?: (orderNumber: string) => void;
  onPhone?: (digits: string) => void;
};

const LinkActionsContext = createContext<LinkActions | null>(null);

export function LinkActionsProvider({ value, children }: { value: LinkActions | null; children: ReactNode }) {
  return <LinkActionsContext.Provider value={value}>{children}</LinkActionsContext.Provider>;
}

/** Ctrl/⌘/Shift yoki o'rta tugma — brauzer o'zi ochsin. */
function isPlainClick(event: React.MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function LinkifiedText({
  text,
  linkClassName = "text-link",
}: {
  text: string;
  /** Fon rangiga qarab: brend pufakda oq (`text-link-on-brand`), oddiyda brend rangi. */
  linkClassName?: string;
}) {
  const segments = useMemo(() => linkify(text), [text]);
  const actions = useContext(LinkActionsContext);

  if (segments.every((segment) => segment.type === "text")) {
    return <>{text}</>;
  }

  const className = cn(
    "cursor-pointer break-all underline underline-offset-2 hover:no-underline",
    linkClassName,
  );
  const stop = (event: React.MouseEvent) => event.stopPropagation();

  return (
    <>
      {segments.map((segment, index) => {
        switch (segment.type) {
          case "url":
            return (
              <a
                key={index}
                href={segment.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={stop}
                className={className}
              >
                {segment.value}
              </a>
            );
          case "phone":
            return (
              <a
                key={index}
                href={`tel:+${segment.digits}`}
                onClick={(event) => {
                  stop(event);
                  if (actions?.onPhone && isPlainClick(event)) {
                    event.preventDefault();
                    actions.onPhone(segment.digits);
                    return;
                  }
                  void copyPhone(segment.digits);
                }}
                title={actions?.onPhone ? "Shu raqamdagi zakazlarni ko'rish" : "Telefon raqamini nusxalash"}
                className={cn(className, "tabular")}
              >
                {segment.value}
              </a>
            );
          case "order":
            return (
              <Link
                key={index}
                href={ROUTES.orderSearch(segment.orderNumber)}
                onClick={(event) => {
                  stop(event);
                  if (actions?.onOrder && isPlainClick(event)) {
                    event.preventDefault();
                    actions.onOrder(segment.orderNumber);
                  }
                }}
                title="Buyurtmani ochish"
                className={className}
              >
                {segment.value}
              </Link>
            );
          default:
            return <Fragment key={index}>{segment.value}</Fragment>;
        }
      })}
    </>
  );
}

/** Raqam buferga `+998…` ko'rinishida tushadi; bufer yopiq bo'lsa jim. */
export async function copyPhone(digits: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(`+${digits}`);
    toast.success("Telefon raqami nusxalandi");
  } catch {
    // Dialer baribir ochiladi — nusxa muvaffaqiyatsizligi xato emas.
  }
}
