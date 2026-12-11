import { Money } from "@/components/kit/money";
import { HeroPanel } from "@/components/kit/panel";
import { formatSom, groupThousands } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { ChiefFinance } from "../types";

/** Haq: `null` — narx belgilanmagan, «—» (hech qachon «0 so'm» emas, `MOLIYA_R_F` §0.1). */
export function feeText(fee: number | null): string {
  return fee === null ? "—" : formatSom(fee);
}

type RouteStop = { key: string; label: string; when: string; value: number };

/**
 * Moliyaning bosh bloki: hozir filiallarga qancha topshirish kerak — bitta
 * yirik son; yonida pulning yo'li (kuryer → siz → filial), ostida davr natijasi.
 * «Hozir» va «davrda» sonlari aralashmasin — har birida vaqti yozilgan.
 */
export function MoneyHero({ report, inTransit, productUnits }: { report: ChiefFinance; inTransit: number; productUnits: number }) {
  const { totals } = report;
  const withCouriers = report.byCourier.reduce((sum, row) => sum + row.cashWithCourier, 0);
  return (
    <HeroPanel className="flex flex-col gap-6 sm:gap-8">
      <div className="grid gap-6 lg:grid-cols-5 lg:items-end lg:gap-10">
        <div className="flex min-w-0 flex-col gap-1 lg:col-span-2">
          <h2 className="text-ink-muted text-body font-medium">Filiallarga topshirish kerak</h2>
          <Money value={totals.toHandOver} size="lead" rolling className={totals.toHandOver > 0 ? "text-warn" : "text-ok"} />
          <p className="text-ink-muted text-meta">{"Hozirgi qoldiq — tanlangan davrga bog'liq emas"}</p>
        </div>
        <MoneyRoute
          className="lg:col-span-3"
          stops={[
            { key: "couriers", label: "Kuryerlarda", when: "hozir", value: withCouriers },
            { key: "accepted", label: "Kuryerlardan olindi", when: "davrda", value: totals.cashAccepted },
            { key: "handed", label: "Filiallarga topshirildi", when: "davrda", value: totals.handedOver },
          ]}
        />
      </div>
      <dl className="border-line grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-5 sm:grid-cols-4">
        <HeroStat label="Yetkazildi" value={`${groupThousands(totals.delivered)} zakaz`} hint={`${groupThousands(productUnits)} dona mahsulot`} />
        <HeroStat label="Yo'lda" value={`${groupThousands(inTransit)} zakaz`} hint="hozir kuryerlarda" />
        <HeroStat label="Manzillar" value={groupThousands(totals.addresses)} />
        <HeroStat
          label="Haqingiz"
          value={feeText(totals.fee)}
          hint={totals.missingRate ? "to'liq emas" : "filial alohida to'laydi"}
          warn={totals.missingRate}
        />
      </dl>
    </HeroPanel>
  );
}

function HeroStat({ label, value, hint, warn = false }: { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-muted text-meta">{label}</dt>
      <dd className="text-ink mt-0.5 text-title break-words">{value}</dd>
      {hint ? <dd className={cn("text-meta", warn ? "text-warn" : "text-ink-faint")}>{hint}</dd> : null}
    </div>
  );
}

/** Pulning yo'li: bekatlar va ular orasida oqib turgan chiziq. Telefonda — tik. */
function MoneyRoute({ stops, className }: { stops: readonly RouteStop[]; className?: string }) {
  return (
    <ol className={cn("flex flex-col sm:flex-row", className)}>
      {stops.map((stop, index) => {
        const last = index === stops.length - 1;
        return (
          <li key={stop.key} className="flex min-w-0 gap-3 sm:flex-1 sm:flex-col">
            <span aria-hidden className="flex flex-col items-center pt-1 sm:flex-row sm:pt-0">
              <span className="bg-rail-gold size-2.5 shrink-0 rounded-full" />
              {last ? null : (
                <>
                  <span className="border-line-strong my-1 flex-1 border-l border-dashed sm:hidden" />
                  <span className="flow-line mx-2 hidden flex-1 sm:block" />
                </>
              )}
            </span>
            <div className={cn("flex min-w-0 flex-col gap-0.5 sm:pr-4", !last && "pb-4 sm:pb-0")}>
              <span className="text-ink-muted text-meta">
                {stop.label}
                <span className="text-ink-faint">{` · ${stop.when}`}</span>
              </span>
              <Money value={stop.value} size="title" />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
