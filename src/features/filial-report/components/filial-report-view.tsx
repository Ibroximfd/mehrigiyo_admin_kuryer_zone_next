"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { parseAsArrayOf, parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { Reveal } from "@/components/fx/reveal";
import { HeroPanel } from "@/components/kit/panel";
import { EmptyView } from "@/components/kit/state-views";
import { Skeleton } from "@/components/ui/skeleton";
import { SheetPeriodBar } from "@/features/sales-sheet/components/sheet-period-bar";
import { useSheetPeriod } from "@/features/sales-sheet/use-sheet-period";
import type { SheetPeriodControls } from "@/features/sales-sheet/use-sheet-period";
import { usePerfTier } from "@/hooks/use-perf-tier";
import { queryKeys } from "@/lib/query-keys";

import { fetchFilialReport } from "../api";
import { DRILL_KINDS, drillTarget } from "../links";
import type { DrillKind, DrillRange, DrillTarget } from "../links";
import { shownFilialName } from "../names";
import type { FilialNames } from "../names";
import type { FilialReport } from "../types";
import { useFilialNames } from "../use-filial-names";
import { DrillOrdersSheet } from "./drill-orders-sheet";
import { FilialCardView } from "./filial-card";
import { FilialDetailView } from "./filial-detail-view";
import { AddressLine, MoneyLead, OrderFigures } from "./filial-figures";
import { OrdersExportButton } from "./orders-export-dialog";
import { ReportState } from "./report-state";
import { SettlementsBlock } from "./settlements";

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
      <PageSwap page={page.filial === null ? "all" : `filial-${page.filial}`} forward={page.filial !== null}>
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
      </PageSwap>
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

const SWAP_SHIFT_PX = 28;

/**
 * Ro'yxat ↔ filial sahifasi: ichkariga kirilsa o'ngdan, qaytilsa chapdan
 * keladi — qayerda turgani seziladi. Zaif mashinada va harakat
 * kamaytirilganda birdan almashadi.
 */
function PageSwap({ page, forward, children }: { page: string; forward: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const tier = usePerfTier();
  const instant = reduced === true || tier === "low";
  return (
    <div className="-mx-2 overflow-x-clip px-2">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={page}
          initial={{ opacity: 0, x: instant ? 0 : forward ? SWAP_SHIFT_PX : -SWAP_SHIFT_PX }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: instant ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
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
          <div className="flex flex-col gap-5">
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
            <div className="grid gap-5 xl:grid-cols-2">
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
          </div>
        )
      }
    </ReportState>
  );
}

/**
 * Hamma filial bo'yicha jami — sahifaning yetakchi bloki, bir qarashda:
 * chapda pul, o'ngda zakazlar. Serverning `totals` bloki (filiallar
 * yig'indisi = sotuv jadvali, 187 §3).
 */
export function TotalsBlock({ report, action }: { report: FilialReport; action: React.ReactNode }) {
  const { totals } = report;
  return (
    <Reveal index={0}>
      <HeroPanel className="flex flex-col gap-6">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="text-ink text-title">Hamma filiallar</h2>
            <p className="text-ink-muted text-meta">Sotuv jadvalidagi jami bilan bir xil</p>
          </div>
          {action}
        </header>
        <div className="grid gap-7 lg:grid-cols-2 lg:gap-12">
          <MoneyLead money={totals.money} ownChain={false} size="lead" />
          <OrderFigures orders={totals.orders} order={1} />
        </div>
        <AddressLine addresses={totals.addresses} className="border-line border-t pt-4" />
      </HeroPanel>
    </Reveal>
  );
}

function CardsSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-label="Yuklanmoqda">
      <Skeleton className="h-72 rounded-3xl" />
      <div className="grid gap-5 xl:grid-cols-2">
        {[0, 1].map((index) => (
          <Skeleton key={index} className="h-96 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
