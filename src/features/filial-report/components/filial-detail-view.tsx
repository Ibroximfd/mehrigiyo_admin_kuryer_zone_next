"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { Reveal } from "@/components/fx/reveal";
import { HeroPanel, Panel } from "@/components/kit/panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FilialImportActions } from "@/features/order-import/components/filial-import-actions";
import { errorMessage } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

import { downloadFilialExcel, fetchFilialDetail } from "../api";
import { drillTarget } from "../links";
import type { DrillKind, DrillRange, DrillTarget } from "../links";
import { shownFilialName } from "../names";
import type { FilialNames } from "../names";
import { hasOwnChain, isOwnSettlement } from "../types";
import type { FilialDetail } from "../types";
import { DaysPanel } from "./days-panel";
import { CouriersPanel, ImportsPanel, ProductsPanel, RefusalPanel } from "./detail-lists";
import { FilialTitle, LastImport, OwnChainNote } from "./filial-card";
import { AddressLine, MoneyLead, MoneySums, OrderFigures } from "./filial-figures";
import { HandoverAction, HandoverList } from "./handover-section";
import { OrdersExportButton } from "./orders-export-dialog";
import { ReportState } from "./report-state";
import { ChainStartBadge, SettlementSums } from "./settlements";

/**
 * Filial sahifasi (178 A.3, 187 §4): tepada ro'yxatdagi kabi yetakchi blok
 * (sotuv va zakazlar, sonlar bosiladi), keyin pul hisobi va `own` zanjiri
 * («Topshirdim»), kunlar grafigi, kuryerlar, mahsulotlar, atkaz sabablari.
 * Excel — serverda, rasmiy nom bilan.
 */
export function FilialDetailView({
  filialId,
  range,
  names,
  onRename,
  onBack,
  onDrill,
}: {
  filialId: number;
  range: DrillRange;
  names: FilialNames;
  onRename: (filial: { id: number; name: string }, value: string) => boolean;
  onBack: () => void;
  onDrill: (target: DrillTarget, kind: DrillKind, day?: string | null) => void;
}) {
  const detail = useQuery({
    queryKey: queryKeys.chiefFilialDetail(filialId, { from: range.dateFrom, to: range.dateTo }),
    queryFn: ({ signal }) => fetchFilialDetail(filialId, range, signal),
  });

  return (
    <div className="flex flex-col gap-5">
      <Button variant="ghost" onClick={onBack} className="self-start">
        <ArrowLeft />
        Filiallar
      </Button>
      <ReportState query={detail} skeleton={<DetailSkeleton />}>
        {(data) => (
          <DetailBody
            detail={data}
            range={range}
            names={names}
            onRename={onRename}
            // 216: eski havola markaz id si bilan (`?filial=3`) — server logistika kartasini beradi, ro'yxat uning markazlari bilan.
            onDrill={(kind, day) => onDrill(drillTarget(data), kind, day ?? null)}
          />
        )}
      </ReportState>
    </div>
  );
}

export function DetailBody({
  detail,
  range,
  names,
  onRename,
  onDrill,
}: {
  detail: FilialDetail;
  range: DrillRange;
  names: FilialNames;
  onRename: (filial: { id: number; name: string }, value: string) => boolean;
  onDrill: (kind: DrillKind, day?: string) => void;
}) {
  const ownChain = hasOwnChain(detail);
  const shownName = shownFilialName(names, detail.filial).name;
  return (
    <div className="flex flex-col gap-5">
      <Reveal index={0}>
        <HeroPanel className="flex flex-col gap-6">
          {/* Nom va xususiyatlar to'liq kenglikda (kesilmaydi), amallar — keng ekranda o'ngda, torida ostida. */}
          <header className="flex flex-col gap-3 lg:flex-row lg:items-start">
            <FilialTitle card={detail} names={names} onRename={onRename} className="min-w-0 flex-1" />
            <div className="flex flex-wrap gap-2">
              <OrdersExportButton
                filials={[{ id: detail.filial.id, code: detail.filial.code, name: shownName }]}
                complete={false}
                range={range}
              />
              <ExcelButton filial={detail.filial} range={range} />
              {/* Fayldan yuklash (javob 189) — shu filialga, oyna joyida ochiladi. */}
              <FilialImportActions filial={{ id: detail.filial.id, name: shownName }} />
            </div>
          </header>
          <div className="grid gap-7 lg:grid-cols-2 lg:gap-12">
            <MoneyLead money={detail.money} ownChain={ownChain} size="lead" />
            <OrderFigures orders={detail.orders} onDrill={(kind) => onDrill(kind)} order={1} />
          </div>
          <div className="border-line flex flex-col gap-2 border-t pt-4">
            <AddressLine addresses={detail.addresses} />
            <LastImport value={detail.lastImport} />
          </div>
        </HeroPanel>
      </Reveal>

      <Reveal index={1} className="flex flex-col gap-5">
        <MoneyPanel detail={detail} range={range} ownChain={ownChain} />
        <LogisticsPanel detail={detail} />
        {detail.days.length > 0 ? <DaysPanel days={detail.days} ownChain={ownChain} onDrill={onDrill} /> : null}
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <CouriersPanel rows={detail.couriers} />
          <div className="flex min-w-0 flex-col gap-5">
            <ProductsPanel rows={detail.products} />
            <RefusalPanel rows={detail.refusalReasons} />
          </div>
        </div>
        <ImportsPanel rows={detail.imports} />
        <p className="text-ink-faint text-meta">
          {"Bosh kuryerning kuryer-kunga qo'lda yozgan skidkasi va Click'i filialga bo'linmaydi — ular logist Kassasida qoladi."}
        </p>
      </Reveal>
    </div>
  );
}

function MoneyPanel({ detail, range, ownChain }: { detail: FilialDetail; range: DrillRange; ownChain: boolean }) {
  const own = isOwnSettlement(detail.filial);
  return (
    <Panel
      title="Pul"
      hint={
        own
          ? "Alohida hisob: pulni filialga o'zingiz topshirasiz va «Topshirdim» bilan yozasiz."
          : // 206: zanjir har logistika bilan alohida — server uni shu filial bilan bersa, ostida turadi.
            "Bu filial puli logist Kassasi orqali — pul zanjiri Filiallar sahifasida."
      }
      action={own ? <HandoverAction detail={detail} range={range} /> : undefined}
    >
      <div className="flex flex-col gap-3 px-4 pb-5 sm:px-5">
        <MoneySums money={detail.money} ownChain={ownChain} />
        <OwnChainNote filial={detail.filial} />
      </div>
      {own ? <HandoverList detail={detail} range={range} /> : null}
    </Panel>
  );
}

/** Shu logistika bilan qarz (206 §2) — Filiallar sahifasidagi blokning o'zi; server bermasa chizilmaydi. */
function LogisticsPanel({ detail }: { detail: FilialDetail }) {
  const hub = detail.logisticsSettlement;
  if (!hub) return null;
  return (
    <Panel
      title="Logist bilan hisob"
      hint="Logist Kassasidagi qatoringiz bilan bir xil. Pulni logistga topshirasiz, «Oldim»ni logist yozadi."
      action={<ChainStartBadge hub={hub} />}
    >
      <div className="px-4 pb-5 sm:px-5">
        <SettlementSums hub={hub} />
      </div>
    </Panel>
  );
}

function ExcelButton({ filial, range }: { filial: { id: number; code: string }; range: DrillRange }) {
  const download = useMutation({
    mutationFn: () => downloadFilialExcel(filial, range),
    onSuccess: (name) => toast.success("Excel yuklab olindi", { description: name }),
    onError: (error) => toast.error(errorMessage(error, "Excel faylini yuklab bo'lmadi")),
  });
  return (
    <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate()}>
      {download.isPending ? <LoaderCircle className="animate-spin" /> : <Download />}
      Excel
    </Button>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-label="Yuklanmoqda">
      <Skeleton className="h-80 rounded-3xl" />
      <Skeleton className="h-56 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}
