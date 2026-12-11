import { UserX } from "lucide-react";
import Link from "next/link";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { Meter, meterMax } from "@/components/kit/meter";
import { Money } from "@/components/kit/money";
import { Panel } from "@/components/kit/panel";
import { regionLabel } from "@/features/orders/regions";
import { formatDateTime } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { countText, moneyText, qtyText } from "../display";
import type { FilialCourierRow, FilialImport, FilialProductRow, RefusalReasonRow } from "../types";

/** Bitta qatorda taqqoslash yo'q — chiziq chizilmaydi (`0`). */
function scaleOf(values: readonly (number | null)[]): number {
  return values.length > 1 ? meterMax(values) : 0;
}

/** Kuryerlar: o'ngda topshirish kerak bo'lgan pul, ostida ishi, chiziqda — yetkazgani. */
export function CouriersPanel({ rows }: { rows: readonly FilialCourierRow[] }) {
  if (rows.length === 0) return null;
  const max = scaleOf(rows.map((row) => row.orders.delivered));
  return (
    <Panel title="Kuryerlar" hint="Kuryersiz — sizning o'rningizda yopilgan zakazlar.">
      <ul className="divide-line divide-y">
        {rows.map((row, index) => (
          <li key={row.courier?.id ?? `none-${index}`} className="flex flex-col gap-2.5 px-4 py-3.5 sm:px-5">
            <div className="flex items-start gap-3">
              {row.courier ? (
                <InitialsAvatar name={row.courier.fullName} personId={row.courier.id} size="md" />
              ) : (
                <span aria-hidden className="bg-subtle text-ink-faint flex size-9 shrink-0 items-center justify-center rounded-full">
                  <UserX className="size-4" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                {row.courier ? (
                  <h3 className="text-ink text-body font-semibold break-words" data-no-translit>
                    {row.courier.fullName}
                  </h3>
                ) : (
                  <h3 className="text-ink-muted text-body font-semibold">Kuryersiz</h3>
                )}
                {row.region ? <p className="text-ink-faint text-meta">{regionLabel(row.region)}</p> : null}
              </div>
              <div className="shrink-0 text-right">
                <Money value={row.money.dueAmount} size="lg" />
                <p className="text-ink-muted text-meta">Topshirish kerak</p>
              </div>
            </div>
            {max > 0 ? <Meter value={row.orders.delivered} max={max} tone="ok" order={index} /> : null}
            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-meta">
              <Stat label="Yetkazildi" value={countText(row.orders.delivered)} />
              <Stat label="Yo'lda" value={countText(row.orders.onRoad)} />
              <Stat label="Atkaz" value={countText(row.orders.refused)} />
              <Stat label="Manzil" value={countText(row.addresses.addressesTotal)} />
              <Stat label="Sotuv" value={moneyText(row.money.salesAmount)} />
            </dl>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink tabular font-semibold">{value}</dd>
    </div>
  );
}

/** Mahsulotlar: chiziq — summa bo'yicha ulush. */
export function ProductsPanel({ rows }: { rows: readonly FilialProductRow[] }) {
  if (rows.length === 0) return null;
  const max = scaleOf(rows.map((row) => row.amount));
  return (
    <Panel title="Mahsulotlar">
      <ul className="divide-line divide-y">
        {rows.map((row, index) => (
          <li key={row.id} className="flex flex-col gap-2 px-4 py-3 sm:px-5">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-ink min-w-0 text-dense font-semibold break-words" data-no-translit>
                {row.name}
              </h3>
              <Money value={row.amount} className="shrink-0" />
            </div>
            {max > 0 ? <Meter value={row.amount} max={max} order={index} /> : null}
            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-meta">
              <Stat label="Sotildi" value={qtyText(row.sold)} />
              <Stat label="Sovg'a" value={qtyText(row.gift)} />
            </dl>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function RefusalPanel({ rows }: { rows: readonly RefusalReasonRow[] }) {
  if (rows.length === 0) return null;
  const max = scaleOf(rows.map((row) => row.count));
  return (
    <Panel title="Atkaz sabablari">
      <ul className="divide-line divide-y">
        {rows.map((row, index) => (
          <li key={row.code ?? `${row.reason}-${index}`} className="flex flex-col gap-2 px-4 py-3 text-dense sm:px-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-ink">{row.reason || row.code || "—"}</span>
              <span className="text-ink tabular font-semibold">{countText(row.count)}</span>
            </div>
            {max > 0 ? <Meter value={row.count} max={max} tone="danger" order={index} /> : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const TH = "px-3 py-2.5 text-right font-medium whitespace-nowrap";
const TD = "tabular px-3 py-2.5 text-right whitespace-nowrap";

/**
 * Davrdagi fayldan yuklashlar (`imports[]`, 197 A11): sonlar va summa —
 * serverniki. Fayl nomi bosilsa o'sha yuklash sahifasi ochiladi.
 */
export function ImportsPanel({ rows }: { rows: readonly FilialImport[] }) {
  if (rows.length === 0) return null;
  return (
    <Panel title="Fayldan yuklashlar" hint="Fayl nomini bossangiz — yuklash ochiladi.">
      <div className="border-line overflow-x-auto border-t">
        <table className="w-full min-w-3xl text-dense">
          <thead>
            <tr className="text-ink-muted border-line border-b text-meta">
              <th className="px-4 py-2.5 text-left font-medium sm:px-5">Fayl</th>
              <th className="px-3 py-2.5 text-left font-medium">Yuklandi</th>
              <th className={TH}>Qatorlar</th>
              <th className={TH}>Yaratildi</th>
              <th className={TH}>O&apos;tkazildi</th>
              <th className={cn(TH, "pr-4 sm:pr-5")}>Summa</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={cn("border-line hover:bg-subtle border-b transition-colors last:border-b-0", row.undone && "bg-subtle")}
              >
                <td className="px-4 py-2.5 sm:px-5">
                  <Link href={ROUTES.importDetail(row.id)} className="text-link break-all hover:underline" data-no-translit>
                    {row.fileName || `#${row.id}`}
                  </Link>
                  {row.undone ? <span className="text-warn block text-meta">Bekor qilingan</span> : null}
                  {row.deliveryDate ? (
                    <span className="text-ink-faint block text-meta">{`Yetkazish: ${dayTitle(row.deliveryDate)}`}</span>
                  ) : null}
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  <span className="text-ink tabular">{row.at ? formatDateTime(row.at) : "—"}</span>
                  {row.by?.fullName ? (
                    <span className="text-ink-faint block text-meta" data-no-translit>
                      {row.by.fullName}
                    </span>
                  ) : null}
                </td>
                <td className={TD}>{countText(row.rowsTotal)}</td>
                <td className={TD}>{countText(row.created)}</td>
                <td className={TD}>{countText(row.skipped)}</td>
                <td className={cn(TD, "text-ink pr-4 font-semibold sm:pr-5")}>{moneyText(row.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
