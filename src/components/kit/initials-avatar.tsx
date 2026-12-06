"use client";

import { useState } from "react";

import { avatarHueOf } from "@/lib/avatar-hue";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Bosh harflar foni:
 *   `hue`   — XODIM: fon odamning o'zidan (id, bo'lmasa ism) — har xodimga
 *             doimiy rang (`globals.css` → `[data-avatar-hue]`);
 *   `brand` — to'q brend rangi;
 *   `soft`  — och brend rangi (mijoz, o'z profilim);
 *   `rail`  — yon panel ustida: rail aksentining yumshoq foni.
 */
const TONE = {
  hue: "avatar-fallback",
  brand: "bg-brand text-brand-ink",
  soft: "bg-brand-soft text-brand",
  rail: "bg-rail-accent/16 text-rail-accent",
} as const;

/**
 * Avatar — doirada xodim rasmi, rasm bo'lmasa ism bosh harflari (mas'ul,
 * mijoz; `Main.dc.html` "MX").
 *
 * `src` — xodim profil rasmi (hujjat 157 §7). Bosh harflar doim ostida
 * turadi: rasm yuklanguncha ham, yuklanmay qolsa ham joy bo'sh qolmaydi va
 * foni o'zgarmaydi. Mijoz avatariga `src` berilmaydi — u bosh harflar
 * (`tone="soft"`).
 */
export function InitialsAvatar({
  name,
  personId = null,
  src = null,
  size = "sm",
  tone = "hue",
  fallback = "?",
  title,
  className,
}: {
  name: string;
  /** Xodim (o'rin) id si — `hue` foni shundan; berilmasa ismdan. */
  personId?: number | null;
  /** To'liq manzil (`asAvatarUrl` dan o'tgan); `null` — rasm yo'q. */
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  tone?: keyof typeof TONE;
  /** Ismdan bosh harf chiqmasa ko'rsatiladigan belgi. */
  fallback?: string;
  title?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      data-no-translit
      data-avatar-hue={tone === "hue" ? avatarHueOf(personId, name) : undefined}
      title={title}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold",
        TONE[tone],
        size === "xs" && "size-5 text-fine",
        size === "sm" && "size-6 text-fine",
        size === "md" && "size-9 text-meta",
        size === "lg" && "size-11 text-body",
        size === "xl" && "text-display size-32",
        className,
      )}
    >
      {initials(name) || fallback}
      <AvatarPhoto src={src} />
    </span>
  );
}

/**
 * Rasm qatlami — o'z shakli bor avatar qobig'i uchun (kvadrat plitka, chip
 * ichidagi belgi): qobiq `relative overflow-hidden` bo'ladi, bosh harflar
 * ostida qoladi. Manzil yo'q yoki rasm yuklanmadi — hech narsa chizilmaydi.
 *
 * `next/image` emas, oddiy `<img>`: manzil backenddan keladi va statik
 * eksportda optimizatsiya baribir o'chirilgan (`next.config.ts`). `alt`
 * bo'sh — ism yonida yozilgan.
 */
export function AvatarPhoto({ src }: { src?: string | null }) {
  // Manzilning o'zini saqlaymiz: rasm almashsa xato holati o'z-o'zidan tozalanadi.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || src === failedSrc) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- statik eksport: next/image optimizatsiyasi yo'q
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailedSrc(src)}
      // `bg-surface` — shaffof joyi bor rasm ostidan bosh harflar ko'rinmaydi.
      className="bg-surface absolute inset-0 size-full object-cover"
    />
  );
}
