"use client";

import { useQuery } from "@tanstack/react-query";
import { ChartColumnBig, Lock, TriangleAlert } from "lucide-react";

import { Reveal } from "@/components/fx/reveal";
import { PeriodPicker } from "@/components/kit/period-picker";
import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { TrackedProduct } from "@/features/catalog/types";
import { useTrackedProducts } from "@/features/catalog/use-tracked-products";
import type { ChiefMe } from "@/features/chief/types";
import { regionLabel } from "@/features/orders/regions";
import { useDayRange } from "@/hooks/use-day-range";
import { errorMessage } from "@/lib/api-client";
import { isAccessDenied } from "@/lib/api-availability";
import { queryKeys } from "@/lib/query-keys";

import { fetchChiefFinance } from "../api";
import { isEmptyReport, productTotals } from "../types";
import type { ChiefFinance } from "../types";
import { CourierMoneyList } from "./courier-money-list";
import { FilialMoneyList } from "./filial-money-list";
import { MoneyHero } from "./money-hero";
import { ProductSales } from "./product-sales";

/**
 * Moliya va hisobot (§4.5, §7) — bitta `chief/finance/`: tepada yetakchi blok
 * (filiallarga qancha topshirish kerak, pulning yo'li, davr natijasi), keyin
 * filiallar va kuryerlar yonma-yon, oxirida mahsulotlar. Kuryer haqi bu
 * hisobotda yo'q — bosh kuryer uni «Sotuv jadvali»da qo'lda yozadi (hujjat 83 §3).
 * Raqamlar serverdan o'z holicha — logistdagi `finance/chiefs/` bilan ayni (F-5).
 * Mahsulotlar — nazoratdagi hammasi, yetkazilmagani 0 bilan (egasi, 2026-12-04): faoliyatsiz
 * davrda ham bo'sh holat ostida ro'yxat turadi. Davr almashganda skelet chiqadi — eski son
 * yangi sana ostida ko'rinmaydi.
 */
export function ReportView({ me }: { me: ChiefMe }) {
  const period = useDayRange();
  const report = useQuery({
    queryKey: queryKeys.chiefReport({ from: period.from, to: period.to }),
    queryFn: ({ signal }) => fetchChiefFinance({ from: period.from, to: period.to }, signal),
  });
  const catalog = useTrackedProducts().products;

  return (
    <div className="flex flex-col gap-5">
      <PeriodPicker period={period} />
      {report.isPending ? (
        <ReportSkeleton />
      ) : report.isError && isAccessDenied(report.error) ? (
        <EmptyView
          Icon={Lock}
          title="Moliya sizga ochilmagan"
          description="Dopuskni asosiy filialning bosh logisti beradi."
          className="border-line bg-surface rounded-2xl border"
        />
      ) : report.isError ? (
        <ErrorView
          message={errorMessage(report.error, "Hisobotni yuklashda xatolik")}
          onRetry={() => void report.refetch()}
          className="border-line bg-surface rounded-2xl border"
        />
      ) : isEmptyReport(report.data) ? (
        <>
          <EmptyView
            Icon={ChartColumnBig}
            title="Bu davrda yetkazilgan zakaz yo'q"
            description="Boshqa kunni yoki kengroq oraliqni tanlang."
            action={
              period.preset === "today" ? (
                <Button variant="outline" onClick={period.setYesterday}>
                  Kechani ko&apos;rish
                </Button>
              ) : undefined
            }
            className="border-line bg-surface rounded-2xl border"
          />
          <ProductSales products={productTotals(report.data.byCourier, catalog, report.data.products)} />
        </>
      ) : (
        <ReportBody report={report.data} inTransit={me.summary.active} catalog={catalog} />
      )}
    </div>
  );
}

export function ReportBody({
  report,
  inTransit,
  catalog,
}: {
  report: ChiefFinance;
  inTransit: number;
  catalog: readonly TrackedProduct[] | null;
}) {
  const products = productTotals(report.byCourier, catalog, report.products);
  const productUnits = products.reduce((sum, row) => sum + row.quantity, 0);
  return (
    <>
      <MoneyHero report={report} inTransit={inTransit} productUnits={productUnits} />
      <MissingRatesNotice codes={report.totals.missingRates} show={report.totals.missingRate} />
      <Reveal index={1}>
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <FilialMoneyList report={report} />
          <CourierMoneyList rows={report.byCourier} />
        </div>
      </Reveal>
      <Reveal index={2}>
        <ProductSales products={products} />
      </Reveal>
    </>
  );
}

/** `missing_rates` — narxi belgilanmagan viloyatlar: ularning haqi hisobga kirmagan. */
function MissingRatesNotice({ codes, show }: { codes: string[]; show: boolean }) {
  if (!show) return null;
  return (
    <div role="status" className="bg-warn-soft text-warn flex items-start gap-2 rounded-2xl px-4 py-3 text-dense">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-semibold">Ba&apos;zi viloyatlarda manzil narxi belgilanmagan</span>
        {codes.length ? <span>{`: ${codes.map((code) => regionLabel(code)).join(", ")}`}</span> : null}
        <span className="block">Bu viloyatlardagi manzillar haqqa qo&apos;shilmagan — narxni bosh logist qo&apos;yadi.</span>
      </p>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-label="Yuklanmoqda">
      <Skeleton className="h-64 rounded-3xl" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
