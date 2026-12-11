"use client";

import { ArrowRight, BadgeCheck, Building2, FileSpreadsheet, Landmark, Layers, Star, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/fx/reveal";
import { Button } from "@/components/ui/button";
import { FilialImportActions } from "@/features/order-import/components/filial-import-actions";
import { formatDateTime, groupThousands } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { filialBadges, ownChainNotStarted } from "../display";
import type { FilialBadge } from "../display";
import type { DrillKind } from "../links";
import { shownFilialName } from "../names";
import type { FilialNames } from "../names";
import { hasOwnChain } from "../types";
import type { FilialCard, FilialImport } from "../types";
import { AddressLine, MoneyLead, OrderFigures } from "./filial-figures";
import { RenameButton } from "./rename-dialog";

const TRAIT_ICON: Record<string, LucideIcon> = {
  hub: Star,
  centers: Layers,
  own: Wallet,
  "hub-chain": Landmark,
  auto: BadgeCheck,
  upload: FileSpreadsheet,
};

const TRAIT_TEXT: Record<FilialBadge["tone"], string> = {
  brand: "text-brand",
  warn: "text-warn",
  muted: "text-ink-muted",
};

/**
 * Filial nomi va xususiyatlari: chap tomonda belgi (asosiy filial — oltin),
 * nom to'liq (kesilmaydi, kerak bo'lsa ikki qatorga o'tadi), ostida
 * xususiyatlar oddiy gap kabi — belgicha + matn.
 */
export function FilialTitle({
  card,
  names,
  onRename,
  className,
}: {
  card: Pick<FilialCard, "filial" | "centerIds">;
  names: FilialNames;
  onRename: (filial: { id: number; name: string }, value: string) => boolean;
  className?: string;
}) {
  const shown = shownFilialName(names, card.filial);
  const hub = card.filial.isHub;
  return (
    <div className={cn("flex min-w-0 items-start gap-3", className)}>
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          hub ? "bg-gold-soft text-gold" : "bg-brand-soft text-brand",
        )}
      >
        <Building2 className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-1">
          <h3 className="text-ink text-title break-words" data-no-translit>
            {shown.name}
          </h3>
          <RenameButton filial={card.filial} current={shown.name} onRename={onRename} />
        </div>
        {shown.official ? (
          <p className="text-ink-faint -mt-1 text-meta">
            {"Rasmiy nomi: "}
            <span data-no-translit>{shown.official}</span>
          </p>
        ) : null}
        <FilialTraits badges={filialBadges(card.filial, card.centerIds.length)} />
      </div>
    </div>
  );
}

export function FilialTraits({ badges }: { badges: FilialBadge[] }) {
  if (badges.length === 0) return null;
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta">
      {badges.map((badge) => {
        const Icon = TRAIT_ICON[badge.key] ?? Building2;
        return (
          <li key={badge.key} className={cn("inline-flex items-center gap-1", TRAIT_TEXT[badge.tone])}>
            <Icon aria-hidden className="size-3.5 shrink-0" />
            <span>{badge.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** `own` zanjiri qachondan (yoki hali boshlanmagani) — 187 §2. */
export function OwnChainNote({ filial }: { filial: FilialCard["filial"] }) {
  if (filial.settlement !== "own") return null;
  return (
    <p className="text-ink-faint text-meta">
      {ownChainNotStarted(filial) ? (
        "Alohida pul hisobi hali boshlanmagan — zakazlar puli hozircha logist Kassasida"
      ) : (
        <>
          {"Alohida pul hisobi boshlangan kun: "}
          <span className="tabular">{dayTitle(filial.since ?? "")}</span>
        </>
      )}
    </p>
  );
}

/**
 * Oxirgi fayldan yuklash (178 B, 197 A11) — bosilsa o'sha yuklash ochiladi;
 * server `null` bersa hech narsa chizilmaydi. Bekor qilingan yuklash — belgi bilan.
 */
export function LastImport({ value }: { value: FilialImport | null }) {
  if (!value) return null;
  return (
    <Link
      href={ROUTES.importDetail(value.id)}
      className="text-ink-faint hover:text-link focus-visible:text-link flex min-w-0 flex-wrap items-center gap-x-1.5 rounded-sm text-meta transition-colors focus-visible:outline-none"
    >
      <FileSpreadsheet aria-hidden className="size-3.5 shrink-0" />
      <span>Oxirgi yuklash:</span>
      <span className="truncate" data-no-translit>
        {value.fileName}
      </span>
      {value.created !== null ? <span className="tabular shrink-0">{`· ${groupThousands(value.created)} zakaz`}</span> : null}
      {value.at ? <span className="tabular shrink-0">{`· ${formatDateTime(value.at)}`}</span> : null}
      {value.undone ? <span className="text-warn shrink-0">· bekor qilingan</span> : null}
    </Link>
  );
}

/**
 * Filial kartasi (178 G.1 A3): nom, sotuv puli, zakazlar, manzillar. Kartaning
 * istalgan joyi bosilsa — filial sahifasi; sonlar bosilsa — o'sha zakazlar;
 * pastdagi tugmalar — fayldan yuklash. Ostki qatlam — butun kartani qoplagan
 * tugma, ustidagi kontent faqat o'z tugmalari bilan bosiladi.
 */
export function FilialCardView({
  card,
  index,
  names,
  onRename,
  onOpen,
  onDrill,
}: {
  card: FilialCard;
  /** Kirish animatsiyasidagi tartib — kartalar to'lqin bo'lib ochiladi. */
  index: number;
  names: FilialNames;
  onRename: (filial: { id: number; name: string }, value: string) => boolean;
  onOpen: () => void;
  onDrill: (kind: DrillKind) => void;
}) {
  return (
    <Reveal index={index} className="h-full">
      <article className="lift group border-line bg-surface shadow-e1 hover:border-line-strong hover:shadow-e3 relative h-full rounded-2xl border">
        <button
          type="button"
          onClick={onOpen}
          tabIndex={-1}
          aria-hidden
          className="absolute inset-0 cursor-pointer rounded-2xl"
        />
        <div className="pointer-events-none relative flex h-full flex-col gap-5 p-4 sm:p-5 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          {/* `basis-60`: telefonda «Batafsil ko'rish» nomni siqmaydi — pastki qatorga tushadi. */}
          <header className="flex flex-wrap items-start gap-3">
            <FilialTitle card={card} names={names} onRename={onRename} className="flex-1 basis-60" />
            <Button variant="outline" size="sm" onClick={onOpen} className="shrink-0">
              Batafsil ko&apos;rish
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </Button>
          </header>
          <MoneyLead money={card.money} ownChain={hasOwnChain(card)} order={index} />
          <OrderFigures orders={card.orders} onDrill={onDrill} order={index + 1} className="border-line border-t pt-4" />
          <div className="flex flex-col gap-1.5">
            <AddressLine addresses={card.addresses} />
            <OwnChainNote filial={card.filial} />
          </div>
          <footer className="border-line mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
            <LastImport value={card.lastImport} />
            <div className="ml-auto flex flex-wrap gap-2">
              <FilialImportActions filial={{ id: card.filial.id, name: shownFilialName(names, card.filial).name }} size="sm" />
            </div>
          </footer>
        </div>
      </article>
    </Reveal>
  );
}
