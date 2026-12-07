"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, Landmark, Layers, Route } from "lucide-react";
import { parseAsArrayOf, parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { Reveal } from "@/components/fx/reveal";
import { Section } from "@/components/kit/key-figures";
import { EmptyView } from "@/components/kit/state-views";
import { Skeleton } from "@/components/ui/skeleton";
import { SheetPeriodBar } from "@/features/sales-sheet/components/sheet-period-bar";
import { useSheetPeriod } from "@/features/sales-sheet/use-sheet-period";
import type { SheetPeriodControls } from "@/features/sales-sheet/use-sheet-period";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";

import { fetchFilialReport } from "../api";
import { carryInNote, chainStartLabel, hubCardView, moneyText, settlementsView } from "../display";
import type { SettlementsView } from "../display";
import { DRILL_KINDS, drillTarget } from "../links";
import type { DrillKind, DrillRange, DrillTarget } from "../links";
import { shownFilialName } from "../names";
import type { FilialNames } from "../names";
import type { FilialReport, HubSettlement } from "../types";
import { useFilialNames } from "../use-filial-names";
import { DrillOrdersSheet } from "./drill-orders-sheet";
import { FilialCardView } from "./filial-card";
import { FilialDetailView } from "./filial-detail-view";
import { AddressLine, MoneyStrip, OrderOverview, Receipt } from "./filial-figures";
import { OrdersExportButton } from "./orders-export-dialog";
import { ReportState } from "./report-state";

/**
 * Sahifa holati URLda: filial sahifasi `?filial=`, son ro'yxati `?drill=&df=` (+ kartaning markazlari
 * `&dc=2,3,6`, 216; kun qatori `&dd=`). `dc` siz eski havola — faqat `df`.
 */
const PAGE_PARAMS = {
  filial: parseAsInteger,
  drill: parseAsStringLiteral(DRILL_KINDS),
  df: parseAsInteger,
  dc: parseAsArrayOf(parseAsInteger),
  dd: parseAsString,
};

/**
 * «Filiallar hisoboti» (hujjat 178 A, javob 187): davr tanlagich (sotuv
 * jadvalidagi — kun / hafta / oy / oraliq, URLda), tepada hamma filial jami,
 * keyin har filial kartasi (hub birinchi) va hub filiallar puli. Filial
 * bosilsa — uning sahifasi; son bosilsa — shu sonning zakazlari.
 */
export function FilialReportView() {
  const controls = useSheetPeriod();
  const [page, setPage] = useQueryStates(PAGE_PARAMS);
  const { names, rename } = useFilialNames();
  const range: DrillRange = controls.range;

  const openDrill = (target: DrillTarget, kind: DrillKind, day: string | null = null) =>
    void setPage({ drill: kind, df: target.filialId, dc: target.salesFilialIds, dd: day });
  const closeDrill = () => void setPage({ drill: null, df: null, dc: null, dd: null });

  return (
    <div className="flex flex-col gap-5">
      <SheetPeriodBar controls={controls} />
      {page.filial !== null ? (
        <FilialDetailView
          filialId={page.filial}
          range={range}
          names={names}
          onRename={rename}
          onBack={() => void setPage({ filial: null })}
          onDrill={openDrill}
        />
      ) : (
        <FilialCards
          controls={controls}
          names={names}
          onRename={rename}
          onOpen={(filialId) => void setPage({ filial: filialId })}
          onDrill={openDrill}
        />
      )}
      {page.drill !== null && page.df !== null ? (
        <DrillOrdersSheet
          kind={page.drill}
          filialId={page.df}
          salesFilialIds={page.dc && page.dc.length > 0 ? page.dc : [page.df]}
          range={page.dd ? { dateFrom: page.dd, dateTo: page.dd } : range}
          names={names}
          onClose={closeDrill}
        />
      ) : null}
    </div>
  );
}

function FilialCards({
  controls,
  names,
  onRename,
  onOpen,
  onDrill,
}: {
  controls: SheetPeriodControls;
  names: FilialNames;
  onRename: (filial: { id: number; name: string }, value: string) => boolean;
  onOpen: (filialId: number) => void;
  onDrill: (target: DrillTarget, kind: DrillKind) => void;
}) {
  const range = controls.range;
  const report = useQuery({
    queryKey: queryKeys.chiefFilialReport({ from: range.dateFrom, to: range.dateTo }),
    queryFn: ({ signal }) => fetchFilialReport(range, signal),
  });

  return (
    <ReportState query={report} skeleton={<CardsSkeleton />}>
      {(data) =>
        data.filials.length === 0 ? (
          <EmptyView
            Icon={Building2}
            title="Filial yo'q"
            description="Sizga bog'langan faol markaz topilmadi. Filiallarni bosh logist sozlaydi."
            className="border-line bg-surface rounded-2xl border"
          />
        ) : (
          <>
            <TotalsBlock
              report={data}
              action={
                <OrdersExportButton
                  filials={data.filials.map((card) => ({
                    id: card.filial.id,
                    code: card.filial.code,
                    name: shownFilialName(names, card.filial).name,
                  }))}
                  complete
                  range={range}
                />
              }
            />
            <div className="grid gap-4 xl:grid-cols-2">
              {data.filials.map((card, index) => (
                <FilialCardView
                  key={card.filial.id}
                  card={card}
                  index={index + 1}
                  names={names}
                  onRename={onRename}
                  onOpen={() => onOpen(card.filial.id)}
                  onDrill={(kind) => onDrill(drillTarget(card), kind)}
                />
              ))}
            </div>
            <SettlementsBlock report={data} names={names} />
          </>
        )
      }
    </ReportState>
  );
}

/**
 * Pul zanjirlari (187 §3, hujjat 206 §2): har LOGISTIKA bilan alohida zanjir —
 * logist Kassasidagi shu bosh kuryer qatori bilan aynan bir xil. Faqat o'qish:
 * «Oldim»ni o'sha logistika logisti yozadi. Eski server — yagona hub bloki.
 * Hamma son serverdan; Jami qatori yo'q (server zanjirlar jamisini bermaydi).
 */
function SettlementsBlock({ report, names }: { report: FilialReport; names: FilialNames }) {
  const view = settlementsView(report);
  if (!view) return null;
  return (
    <Reveal index={report.filials.length + 1}>
      <Section
        title={view.perLogistics ? "Logistikalar bo'yicha pul" : "Hub filiallar puli"}
        description={
          view.perLogistics
            ? "Har logistika bilan alohida pul zanjiri — o'sha logist Kassasidagi qatoringiz bilan bir xil. Pulni o'sha logistga topshirasiz, «Oldim»ni logist yozadi."
            : "Logist Kassasidagi qatoringiz bilan bir xil. Pulni logistga topshirasiz, «Oldim»ni logist yozadi."
        }
      >
        <SettlementCards view={view} report={report} names={names} />
      </Section>
    </Reveal>
  );
}

function SettlementCards({ view, report, names }: { view: SettlementsView; report: FilialReport; names: FilialNames }) {
  if (view.items.length === 0) {
    return (
      <EmptyView
        Icon={Route}
        title="Logistikalar bilan pul zanjiri yo'q"
        description="Bu davrda hech bir logistika zakazini yetkazmagansiz yoki zanjir hali boshlanmagan."
        className="border-line bg-surface rounded-2xl border"
      />
    );
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {view.items.map((hub, index) => (
        <SettlementCard key={hub.logistics?.id ?? `hub-${index}`} hub={hub} report={report} names={names} />
      ))}
    </div>
  );
}

/** Bitta zanjir: qarz cheki, zanjir boshi belgisi va kesim izohi. */
function SettlementCard({ hub, report, names }: { hub: HubSettlement; report: FilialReport; names: FilialNames }) {
  const members = report.filials
    .filter((card) => hub.filialIds.includes(card.filial.id))
    .map((card) => shownFilialName(names, card.filial).name);
  const cardView = hubCardView(hub);
  // Eski server: karta qatori yo'q — «sotuv ichida» shu yerda aytiladi.
  const legacyCardHint = !cardView.card && !cardView.deducted && hub.cardInDue === true ? "karta sotuv ichida" : undefined;
  const carryIn = carryInNote(hub.cutoverCarryIn);
  const since = hub.chainSince ?? hub.since;
  return (
    <article className="border-line bg-surface shadow-e1 flex flex-col gap-3 rounded-2xl border p-4 sm:p-5">
      {hub.logistics ? (
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span aria-hidden className="bg-brand-soft text-brand flex size-9 shrink-0 items-center justify-center rounded-xl">
            <Route className="size-4" />
          </span>
          <h3 className="text-ink text-title min-w-0 break-words" data-no-translit>
            {hub.logistics.name}
          </h3>
          {hub.chainStart ? (
            <span className="bg-warn-soft text-warn rounded-full px-2.5 py-0.5 text-meta font-medium">
              {chainStartLabel(hub.chainStart)}
            </span>
          ) : null}
        </header>
      ) : null}
      {members.length > 0 ? (
        <p className="text-ink-muted flex flex-wrap items-center gap-1.5 text-meta">
          <Landmark aria-hidden className="text-ink-faint size-4" />
          <span>Filiallar:</span>
          <span className="text-ink" data-no-translit>
            {members.join(", ")}
          </span>
        </p>
      ) : null}
      <Receipt
        rows={[
          { key: "opening", label: "O'tgan qarz", value: hub.openingDebt },
          { key: "due", sign: "+", label: "Davrda topshirish kerak", hint: legacyCardHint, value: hub.dueAmount },
          { key: "due_total", sign: "=", label: "Jami topshirish kerak", value: hub.dueTotal },
          { key: "handed", sign: "−", label: "Topshirildi", value: hub.handedOver, tone: "ok" },
          {
            key: "closing",
            sign: "=",
            label: "Qarz",
            value: hub.closingDebt,
            total: true,
            tone: hub.closingDebt === null ? undefined : hub.closingDebt > 0 ? "warn" : "ok",
          },
        ]}
        footnotes={
          <>
            {/* 206 §1: egasi qo'ygan zanjir boshi izohi — o'zbekcha emas bo'lishi mumkin, tarjima qilinmaydi. */}
            {hub.chainStart?.note ? (
              <p>
                {"Izoh: "}
                <span data-no-translit>{hub.chainStart.note}</span>
              </p>
            ) : null}
            {carryIn ? <p className="text-warn font-medium">{carryIn}</p> : null}
            {/* 192 §3.5: karta qatorlari logist Kassasi bilan bir xil; kesim kuni — `card_included_from`. */}
            {cardView.card ? (
              <p>
                {"Karta (bosh kuryer yozgan): "}
                <span className="tabular">{moneyText(cardView.card.value)}</span>
                {` — ${cardView.card.note}`}
              </p>
            ) : null}
            {cardView.deducted ? (
              <p>
                {"Ayirilgan karta: "}
                <span className="tabular">{`− ${moneyText(cardView.deducted.value)}`}</span>
                {cardView.deducted.note ? ` — ${cardView.deducted.note}` : null}
              </p>
            ) : null}
            {cardView.footnote ? <p>{cardView.footnote}</p> : null}
            {since ? (
              <p>
                {"Zanjir boshlangan kun: "}
                <span className="tabular">{dayTitle(since)}</span>
              </p>
            ) : null}
          </>
        }
      />
    </article>
  );
}

/**
 * Hamma filial bo'yicha jami — sahifa tepasida, bir qarashda. Serverning
 * `totals` bloki (filiallar yig'indisi = sotuv jadvali, 187 §3).
 */
function TotalsBlock({ report, action }: { report: FilialReport; action: React.ReactNode }) {
  const { totals } = report;
  return (
    <Reveal index={0}>
      <section className="border-line bg-surface shadow-e1 relative flex flex-col gap-4 overflow-hidden rounded-2xl border p-4 sm:p-5">
        <header className="flex flex-wrap items-start gap-3">
          <span aria-hidden className="bg-brand-soft text-brand flex size-10 shrink-0 items-center justify-center rounded-xl">
            <Layers className="size-5" />
          </span>
          {/* `basis-48`: telefonda tugma sarlavhani siqmaydi — pastki qatorga tushadi. */}
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="text-ink text-title">Hamma filiallar</h2>
            <p className="text-ink-muted text-meta">Sotuv jadvalidagi jami bilan bir xil</p>
          </div>
          <div className="shrink-0">{action}</div>
        </header>
        <OrderOverview orders={totals.orders} />
        <MoneyStrip money={totals.money} ownChain={false} />
        <AddressLine addresses={totals.addresses} />
      </section>
    </Reveal>
  );
}

function CardsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-label="Yuklanmoqda">
      <Skeleton className="h-64 rounded-2xl" />
      <div className="grid gap-4 xl:grid-cols-2">
        {[0, 1].map((index) => (
          <Skeleton key={index} className="h-96 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
