"use client";

import { BadgeCheck, CopyCheck, Gift, LoaderCircle, MapPin, Pencil, Phone, TriangleAlert, Users } from "lucide-react";

import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { dayTitle } from "@/lib/iso-day";
import { cn } from "@/lib/utils";

import { MATCH_LABEL, PAYMENT_LABEL, VERDICT_COLOR, VERDICT_LABEL, rowCodeColor, rowCodeText } from "../codes";
import { UNIT_LABEL, confidenceText, money, phoneText, rowsLabel } from "../display";
import type { ImportItem, ImportRow } from "../types";

/**
 * Ko'rib chiqishdagi bitta qator (= bitta zakaz). Hamma maydon serverdan:
 * hukm, kodlar, mahsulotlar (moslik va ishonch), summalar (katalog · fayl ·
 * yakuniy, skidka/ustama), takror va «shu mijoz» belgilari, xom kataklar.
 */
export function ImportRowCard({
  row,
  place,
  selected,
  busy,
  unconfirmedReasons,
  onSelect,
  onToggleInclude,
  onEdit,
  onConfirmAmount,
}: {
  row: ImportRow;
  /** Viloyat, tuman — lug'atdan tayyor matn. */
  place: string;
  selected: boolean;
  busy: boolean;
  /** `409 unconfirmed_rows` sabablari (shu qator uchun). */
  unconfirmedReasons: string[] | null;
  onSelect: (selected: boolean) => void;
  onToggleInclude: (include: boolean) => void;
  onEdit: () => void;
  onConfirmAmount: () => void;
}) {
  const isError = row.verdict === "error";
  const extraCodes = row.codes.filter((code) => code !== "same_client_open");

  return (
    <article
      id={`import-row-${row.row}`}
      aria-label={rowsLabel(row)}
      className={cn(
        "border-line bg-surface flex flex-col gap-3 rounded-2xl border px-4 py-3.5 transition-colors",
        !row.include && "bg-subtle",
        unconfirmedReasons && "border-danger",
      )}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Checkbox checked={selected} onCheckedChange={(next) => onSelect(next === true)} aria-label="Qatorni tanlash" />
        <span className="text-ink text-dense tabular font-semibold">{rowsLabel(row)}</span>
        {row.verdict ? <StatusPill label={VERDICT_LABEL[row.verdict]} color={VERDICT_COLOR[row.verdict]} size="sm" /> : null}
        {row.duplicateAck ? <StatusPill label="Takror — siz kiritgansiz" color="var(--info)" Icon={CopyCheck} size="sm" /> : null}
        <div className="ml-auto flex items-center gap-2">
          <label
            className={cn(
              "text-dense flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1",
              isError ? "text-ink-faint cursor-not-allowed" : "text-ink hover:bg-subtle",
            )}
          >
            {busy ? (
              <LoaderCircle className="text-brand size-4 animate-spin" aria-hidden />
            ) : (
              <Checkbox
                checked={row.include && !isError}
                disabled={isError}
                onCheckedChange={(next) => onToggleInclude(next === true)}
              />
            )}
            Zakazga kiritish
          </label>
          <Button variant="outline" size="sm" disabled={busy} onClick={onEdit}>
            <Pencil />
            Tuzatish
          </Button>
        </div>
      </header>

      {extraCodes.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Belgilar">
          {extraCodes.map((code) => (
            <li key={code}>
              <StatusPill label={rowCodeText(code)} color={rowCodeColor(code)} size="sm" />
            </li>
          ))}
        </ul>
      ) : null}
      {isError ? <p className="text-danger text-meta font-medium">Xatoni tuzatmaguncha bu qatordan zakaz yaratilmaydi.</p> : null}

      {unconfirmedReasons ? (
        <p role="alert" className="bg-danger-soft text-danger text-meta flex items-start gap-2 rounded-lg px-3 py-2 font-medium">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{`Tasdiq kerak: ${unconfirmedReasons.map(rowCodeText).join(", ") || "sabab ko'rsatilmagan"}`}</span>
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          {/* Faqat ism tarjimadan himoyalanadi — «Ismsiz mijoz» o'giriladi (E2E 41). */}
          <p className="text-ink text-body truncate font-medium">
            {row.clientName ? <span data-no-translit>{row.clientName}</span> : "Ismsiz mijoz"}
          </p>
          <p className="text-ink-muted text-dense flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className={cn("tabular inline-flex items-center gap-1", !row.phone && "text-danger")}>
              <Phone className="size-3.5" aria-hidden />
              {row.phone ? phoneText(row.phone) : <span data-no-translit>{row.phoneRaw || "—"}</span>}
            </span>
            {row.contactPhone ? <span className="tabular">{`Qo'shimcha telefon: ${phoneText(row.contactPhone)}`}</span> : null}
          </p>
          <p className="text-ink-muted text-dense flex items-start gap-1">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span data-no-translit>{place}</span>
              {row.addressText ? (
                <>
                  {" · "}
                  <span data-no-translit>{row.addressText}</span>
                </>
              ) : null}
            </span>
          </p>
          <p className="text-meta">
            {row.zone ? (
              <span className="text-ink-muted">
                {"Zona: "}
                <span data-no-translit>{row.zone.name}</span>
              </span>
            ) : (
              <span className="text-warn">Zona yo&apos;q — tumanni tekshiring</span>
            )}
          </p>
        </div>

        <ul className="flex min-w-0 flex-col gap-1.5" aria-label="Mahsulotlar">
          {row.items.length === 0 ? <li className="text-danger text-dense">Mahsulot aniqlanmadi</li> : null}
          {row.items.map((item, index) => (
            <ItemLine key={`${item.rawName}-${index}`} item={item} />
          ))}
        </ul>
      </div>

      {/* Xato qatordan zakaz yaratilmaydi: katalog/yakuniy summa, skidka, ustama chalg'itadi — faqat fayldagi summa (E2E 22). */}
      {isError ? (
        row.fileAmount !== null ? (
          <dl className="text-dense grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
            <Amount label="Faylda" value={money(row.fileAmount)} />
          </dl>
        ) : null
      ) : (
        <dl className="text-dense grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
          <Amount label="Katalog bo'yicha" value={money(row.catalogAmount)} />
          <Amount label="Faylda" value={money(row.fileAmount)} />
          <Amount label="Yakuniy summa" value={money(row.payableAmount)} strong />
          {row.discountAmount ? <Amount label="Skidka" value={money(row.discountAmount)} /> : null}
          {row.surchargeAmount ? <Amount label="Ustama" value={money(row.surchargeAmount)} /> : null}
        </dl>
      )}

      {row.amountConfirmRequired ? (
        <div className="bg-warn-soft flex flex-wrap items-center gap-3 rounded-lg px-3 py-2">
          <p className="text-warn text-meta min-w-0 flex-1 font-medium">
            Summa shubhali (0 yoki katalog narxidan juda farq qiladi). Tekshirib, aniq tasdiqlang — tasdiqsiz zakaz yaratilmaydi.
          </p>
          <Button size="sm" variant="outline" disabled={busy} onClick={onConfirmAmount}>
            <BadgeCheck />
            Summani tasdiqlash
          </Button>
        </div>
      ) : null}

      <p className="text-ink-muted text-meta flex flex-wrap gap-x-3 gap-y-0.5">
        {row.paymentMethod ? <span>{`To'lov: ${PAYMENT_LABEL[row.paymentMethod]}`}</span> : null}
        {row.deliveryDate ? <span>{`Yetkazish: ${dayTitle(row.deliveryDate)}`}</span> : null}
        {row.orderRef ? (
          <span>
            {"Faylda zakaz №: "}
            <span data-no-translit>{row.orderRef}</span>
          </span>
        ) : null}
        {row.operatorName ? (
          <span>
            {"Operator: "}
            <span data-no-translit>{row.operatorName}</span>
          </span>
        ) : null}
        {row.note ? (
          <span>
            {"Izoh: "}
            <span data-no-translit>{row.note}</span>
          </span>
        ) : null}
      </p>

      {row.duplicateOf ? (
        <p className="text-warn text-meta flex items-center gap-1.5 font-medium">
          <CopyCheck className="size-3.5 shrink-0" aria-hidden />
          <span>
            {"Shu mijozga shu mahsulotlar bilan zakaz bor: "}
            <span className="tabular" data-no-translit>
              {row.duplicateOf.orderNumber || row.duplicateOf.id}
            </span>
          </span>
        </p>
      ) : null}
      {row.sameClientOpen && row.sameClientOpen.orders.length > 0 ? (
        <div className="text-info text-meta flex items-start gap-1.5">
          <Users className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium">Mijozning boshqa ochiq zakazi bor</p>
            <ul className="text-ink-muted mt-0.5 flex flex-col gap-0.5">
              {row.sameClientOpen.orders.map((order) => (
                <li key={order.id} className="flex flex-wrap gap-x-2">
                  <span className="tabular text-ink" data-no-translit>
                    {order.orderNumber || order.id}
                  </span>
                  {order.salesFilial ? <span data-no-translit>{order.salesFilial}</span> : null}
                  {order.courier ? (
                    <span>
                      {"Kuryer: "}
                      <span data-no-translit>{order.courier}</span>
                    </span>
                  ) : (
                    <span>Kuryer berilmagan</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {row.raw.length > 0 ? (
        <details className="group">
          <summary className="text-ink-muted hover:text-ink text-meta cursor-pointer select-none">Fayldagi asl qator</summary>
          <dl className="border-line mt-2 flex flex-col gap-1 rounded-lg border px-3 py-2">
            {row.raw.map(([cell, value]) => (
              <div key={cell} className="flex gap-3">
                <dt className="text-ink-faint text-meta tabular w-12 shrink-0" data-no-translit>
                  {cell}
                </dt>
                <dd className="text-ink text-meta break-words" data-no-translit>
                  {value || "—"}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
    </article>
  );
}

function ItemLine({ item }: { item: ImportItem }) {
  const confidence = item.match === "ai" ? confidenceText(item.confidence) : null;
  return (
    <li className="flex min-w-0 flex-col">
      <span className="text-dense flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className={cn("min-w-0 font-medium", item.productId === null ? "text-danger" : "text-ink")} data-no-translit>
          {item.productName || item.rawName || "—"}
        </span>
        <span className="text-ink-muted tabular">
          {item.quantity !== null ? `${item.quantity} ${item.unit ? UNIT_LABEL[item.unit] : ""}`.trim() : "—"}
        </span>
        {item.isGift ? (
          <span className="text-ok inline-flex items-center gap-1 text-meta font-medium">
            <Gift className="size-3.5" aria-hidden />
            Sovg&apos;a
          </span>
        ) : null}
        {item.price !== null ? <span className="text-ink-faint text-meta tabular">{money(item.price)}</span> : null}
      </span>
      <span className="text-ink-faint text-meta flex flex-wrap gap-x-2">
        {item.match ? <span>{confidence ? `${MATCH_LABEL[item.match]} · ${confidence}` : MATCH_LABEL[item.match]}</span> : null}
        {item.rawName && item.rawName !== item.productName ? (
          <span>
            {"Faylda: "}
            <span data-no-translit>{item.rawName}</span>
          </span>
        ) : null}
      </span>
    </li>
  );
}

function Amount({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-faint text-meta">{label}</dt>
      <dd className={cn("tabular truncate", strong ? "text-ink font-semibold" : "text-ink-muted")}>{value}</dd>
    </div>
  );
}
