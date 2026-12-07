"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, HandCoins, LoaderCircle, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Reveal } from "@/components/fx/reveal";
import { Section } from "@/components/kit/key-figures";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FilialImportActions } from "@/features/order-import/components/filial-import-actions";
import { regionLabel } from "@/features/orders/regions";
import { errorMessage } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { cancelHandover, downloadFilialExcel, fetchFilialDetail } from "../api";
import { countText, moneyText, ownChainNotStarted, qtyText } from "../display";
import { handoverFailure } from "../handover";
import { drillTarget } from "../links";
import type { DrillKind, DrillRange, DrillTarget } from "../links";
import { shownFilialName } from "../names";
import type { FilialNames } from "../names";
import { hasOwnChain, isOwnSettlement } from "../types";
import type { FilialDetail, FilialHandover } from "../types";
import { FilialTitle, LastImport, OwnChainNote } from "./filial-card";
import { AddressLine, MoneyReceipt, OrderOverview } from "./filial-figures";
import { HandoverDialog } from "./handover-dialog";
import { OrdersExportButton } from "./orders-export-dialog";
import { ReportState } from "./report-state";

/**
 * Filial sahifasi (178 A.3, 187 §4): asosiy sonlar (bosiladi), pul va `own`
 * zanjiri («Topshirdim»), kunlar, kuryerlar, mahsulotlar, atkaz sabablari.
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

function DetailBody({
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
  const own = isOwnSettlement(detail.filial);
  const ownChain = hasOwnChain(detail);
  return (
    <>
      <Reveal index={0}>
        <header className="border-line bg-surface shadow-e1 flex flex-col gap-4 rounded-2xl border p-4 sm:p-5">
          {/* Nom va xususiyatlar to'liq kenglikda (kesilmaydi), amallar — keng ekranda o'ngda, torida ostida. */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
            <FilialTitle card={detail} names={names} onRename={onRename} className="min-w-0 flex-1" />
            <div className="flex flex-wrap gap-2">
              <OrdersExportButton
                filials={[{ id: detail.filial.id, code: detail.filial.code, name: shownFilialName(names, detail.filial).name }]}
                complete={false}
                range={range}
              />
              <ExcelButton filial={detail.filial} range={range} />
              {/* Fayldan yuklash (javob 189) — shu filialga, oyna joyida ochiladi. */}
              <FilialImportActions filial={{ id: detail.filial.id, name: shownFilialName(names, detail.filial).name }} />
            </div>
          </div>
          <OrderOverview orders={detail.orders} onDrill={(kind) => onDrill(kind)} />
          <AddressLine addresses={detail.addresses} />
          <LastImport value={detail.lastImport} />
        </header>
      </Reveal>

      <Reveal index={1}>
        <Section
          title="Pul"
          description={
            own
              ? "Alohida hisob: pulni filialga o'zingiz topshirasiz va «Topshirdim» bilan yozasiz."
              : // 206: zanjir har logistika bilan alohida — u Filiallar sahifasidagi pul blokida.
                "Bu filial puli logist Kassasi orqali — pul zanjiri Filiallar sahifasida."
          }
          action={own ? <HandoverAction detail={detail} range={range} /> : undefined}
        >
          <div className="border-line bg-surface shadow-e1 flex flex-col gap-3 rounded-2xl border p-4 sm:p-5">
            <MoneyReceipt money={detail.money} ownChain={ownChain} />
            <OwnChainNote filial={detail.filial} />
          </div>
        </Section>
      </Reveal>

      {own ? <HandoverList detail={detail} range={range} /> : null}
      {detail.imports.length > 0 ? <ImportsTable detail={detail} /> : null}
      {detail.days.length > 0 ? <DaysTable detail={detail} ownChain={ownChain} onDrill={onDrill} /> : null}
      {detail.couriers.length > 0 ? <CouriersTable detail={detail} /> : null}
      {detail.products.length > 0 ? <ProductsTable detail={detail} /> : null}
      {detail.refusalReasons.length > 0 ? <RefusalReasons detail={detail} /> : null}
      <p className="text-ink-faint text-meta">
        {"Bosh kuryerning kuryer-kunga qo'lda yozgan skidkasi va Click'i filialga bo'linmaydi — ular logist Kassasida qoladi."}
      </p>
    </>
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

/** «Topshirdim» tugmasi — alohida pul hisobi boshlangan bo'lsa. */
function HandoverAction({ detail, range }: { detail: FilialDetail; range: DrillRange }) {
  const [open, setOpen] = useState(false);
  if (ownChainNotStarted(detail.filial)) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <HandCoins />
        Topshirdim
      </Button>
      {open ? (
        <HandoverDialog
          filial={{ id: detail.filial.id, name: detail.filial.name, since: detail.filial.since }}
          range={range}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/** Davrdagi «Topshirdim» yozuvlari; bekor qilish — faqat server ruxsat bergan (`can_delete`). */
function HandoverList({ detail, range }: { detail: FilialDetail; range: DrillRange }) {
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: (handover: FilialHandover) => cancelHandover(detail.filial.id, handover.id, range),
    onSuccess: () => {
      toast.success("Yozuv bekor qilindi");
      void queryClient.invalidateQueries({ queryKey: queryKeys.chiefFilialReports });
    },
    onError: (error) => {
      const failure = handoverFailure(error, "Yozuvni bekor qilishda xatolik");
      toast.error(failure.message ?? Object.values(failure.fields)[0] ?? "Yozuvni bekor qilishda xatolik");
      if (failure.stale) void queryClient.invalidateQueries({ queryKey: queryKeys.chiefFilialReports });
    },
  });
  return (
    <Section title="Topshirilgan pul" description="Davrdagi yozuvlar. Bekor qilish — faqat o'zingiz yozgan va o'sha kuni.">
      {detail.handovers.length === 0 ? (
        <p className="border-line bg-surface text-ink-muted rounded-2xl border px-4 py-3 text-dense">Bu davrda yozuv yo&apos;q</p>
      ) : (
        <ul className="border-line bg-surface divide-line divide-y overflow-hidden rounded-2xl border">
          {detail.handovers.map((row) => (
            <li key={row.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3", row.cancelled && "bg-subtle")}>
              {/* 197 B5: bekor qilingan yozuv ro'yxatda qoladi, summaga kirmaydi (server) — chizilgan. */}
              <span className={cn("tabular text-dense font-semibold", row.cancelled ? "text-ink-faint line-through" : "text-ink")}>
                {moneyText(row.amount)}
              </span>
              <span className="text-ink-muted tabular text-meta">{dayTitle(row.date)}</span>
              {row.cancelled ? (
                <span className="text-ink-muted text-meta">
                  {"Bekor qilingan — summaga kirmaydi"}
                  {row.cancelledAt ? <span className="tabular">{` · ${formatDateTime(row.cancelledAt)}`}</span> : null}
                </span>
              ) : null}
              {row.note ? (
                <span className="text-ink-muted min-w-0 flex-1 truncate text-meta" data-no-translit>
                  {row.note}
                </span>
              ) : (
                <span className="flex-1" />
              )}
              <span className="text-ink-faint text-meta">
                {row.by ? <span data-no-translit>{row.by.fullName}</span> : null}
                {row.at ? <span className="tabular">{` · ${formatDateTime(row.at)}`}</span> : null}
              </span>
              {row.canDelete ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={cancel.isPending}
                  onClick={() => cancel.mutate(row)}
                  aria-label={`${moneyText(row.amount)}: bekor qilish`}
                >
                  {cancel.isPending && cancel.variables?.id === row.id ? <LoaderCircle className="animate-spin" /> : <Undo2 />}
                  Bekor qilish
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

const TH = "px-3 py-2.5 text-right font-medium whitespace-nowrap";
const TD = "tabular px-3 py-2.5 text-right whitespace-nowrap";

/** Kunlar (`days[]`, bitta kun so'ralsa bo'sh): kelgan, yetkazildi va atkaz sonlari bosiladi. */
function DaysTable({
  detail,
  ownChain,
  onDrill,
}: {
  detail: FilialDetail;
  ownChain: boolean;
  onDrill: (kind: DrillKind, day?: string) => void;
}) {
  return (
    <Section title="Kunlar">
      <div className="border-line bg-surface overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-3xl text-dense">
          <thead>
            <tr className="text-ink-faint border-line border-b text-meta">
              <th className="px-4 py-2.5 text-left font-medium">Kun</th>
              <th className={TH}>Kelgan</th>
              <th className={TH}>Yetkazildi</th>
              <th className={TH}>Atkaz</th>
              <th className={TH}>Manzil</th>
              <th className={TH}>Sotuv</th>
              <th className={TH}>Topshirish kerak</th>
              {ownChain ? <th className={TH}>Topshirildi</th> : null}
              {ownChain ? <th className={cn(TH, "pr-4")}>Qarz</th> : null}
            </tr>
          </thead>
          <tbody>
            {detail.days.map((day) => (
              <tr key={day.date} className="border-line hover:bg-subtle border-b transition-colors last:border-b-0">
                <td className="text-ink tabular px-4 py-2.5">{dayTitle(day.date)}</td>
                <DrillCell value={day.orders.received} onClick={() => onDrill("received", day.date)} />
                <DrillCell value={day.orders.delivered} onClick={() => onDrill("delivered", day.date)} />
                <DrillCell value={day.orders.refused} onClick={() => onDrill("refused", day.date)} />
                <td className={TD}>{countText(day.addresses.addressesTotal)}</td>
                <td className={TD}>{moneyText(day.money.salesAmount)}</td>
                <td className={cn(TD, "text-ink font-semibold")}>{moneyText(day.money.dueAmount)}</td>
                {ownChain ? <td className={TD}>{moneyText(day.money.handedOver)}</td> : null}
                {ownChain ? <td className={cn(TD, "pr-4 font-semibold")}>{moneyText(day.money.closingDebt)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

/**
 * Davrdagi fayldan yuklashlar (`imports[]`, 197 A11): sonlar va summa —
 * serverniki. Fayl nomi bosilsa o'sha yuklash sahifasi ochiladi.
 */
function ImportsTable({ detail }: { detail: FilialDetail }) {
  return (
    <Section title="Fayldan yuklashlar" description="Fayl nomini bossangiz — yuklash ochiladi.">
      <div className="border-line bg-surface overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-3xl text-dense">
          <thead>
            <tr className="text-ink-faint border-line border-b text-meta">
              <th className="px-4 py-2.5 text-left font-medium">Fayl</th>
              <th className="px-3 py-2.5 text-left font-medium">Yuklandi</th>
              <th className={TH}>Qatorlar</th>
              <th className={TH}>Yaratildi</th>
              <th className={TH}>O&apos;tkazildi</th>
              <th className={cn(TH, "pr-4")}>Summa</th>
            </tr>
          </thead>
          <tbody>
            {detail.imports.map((row) => (
              <tr
                key={row.id}
                className={cn("border-line hover:bg-subtle border-b transition-colors last:border-b-0", row.undone && "bg-subtle")}
              >
                <td className="px-4 py-2.5">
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
                <td className={cn(TD, "text-ink pr-4 font-semibold")}>{moneyText(row.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function DrillCell({ value, onClick }: { value: number | null; onClick: () => void }) {
  return (
    <td className={TD}>
      {value === null || value === 0 ? (
        countText(value)
      ) : (
        <button type="button" onClick={onClick} className="text-link tabular hover:underline">
          {countText(value)}
        </button>
      )}
    </td>
  );
}

function CouriersTable({ detail }: { detail: FilialDetail }) {
  return (
    <Section title="Kuryerlar" description="Kuryersiz — sizning o'rningizda yopilgan zakazlar.">
      <div className="border-line bg-surface overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-3xl text-dense">
          <thead>
            <tr className="text-ink-faint border-line border-b text-meta">
              <th className="px-4 py-2.5 text-left font-medium">Kuryer</th>
              <th className={TH}>Yo&apos;lda</th>
              <th className={TH}>Yetkazildi</th>
              <th className={TH}>Atkaz</th>
              <th className={TH}>Manzil</th>
              <th className={TH}>Sotuv</th>
              <th className={cn(TH, "pr-4")}>Topshirish kerak</th>
            </tr>
          </thead>
          <tbody>
            {detail.couriers.map((row, index) => (
              <tr key={row.courier?.id ?? `none-${index}`} className="border-line hover:bg-subtle border-b transition-colors last:border-b-0">
                <td className="px-4 py-2.5">
                  {row.courier ? (
                    <span className="text-ink font-medium" data-no-translit>
                      {row.courier.fullName}
                    </span>
                  ) : (
                    <span className="text-ink-muted">Kuryersiz</span>
                  )}
                  {row.region ? <span className="text-ink-faint block text-meta">{regionLabel(row.region)}</span> : null}
                </td>
                <td className={TD}>{countText(row.orders.onRoad)}</td>
                <td className={TD}>{countText(row.orders.delivered)}</td>
                <td className={TD}>{countText(row.orders.refused)}</td>
                <td className={TD}>{countText(row.addresses.addressesTotal)}</td>
                <td className={TD}>{moneyText(row.money.salesAmount)}</td>
                <td className={cn(TD, "text-ink pr-4 font-semibold")}>{moneyText(row.money.dueAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function ProductsTable({ detail }: { detail: FilialDetail }) {
  return (
    <Section title="Mahsulotlar">
      <div className="border-line bg-surface overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-xl text-dense">
          <thead>
            <tr className="text-ink-faint border-line border-b text-meta">
              <th className="px-4 py-2.5 text-left font-medium">Mahsulot</th>
              <th className={TH}>Sotildi</th>
              <th className={TH}>Sovg&apos;a</th>
              <th className={cn(TH, "pr-4")}>Summa</th>
            </tr>
          </thead>
          <tbody>
            {detail.products.map((row) => (
              <tr key={row.id} className="border-line hover:bg-subtle border-b transition-colors last:border-b-0">
                <td className="text-ink px-4 py-2.5" data-no-translit>
                  {row.name}
                </td>
                <td className={TD}>{qtyText(row.sold)}</td>
                <td className={TD}>{qtyText(row.gift)}</td>
                <td className={cn(TD, "text-ink pr-4 font-semibold")}>{moneyText(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function RefusalReasons({ detail }: { detail: FilialDetail }) {
  return (
    <Section title="Atkaz sabablari">
      <ul className="border-line bg-surface divide-line divide-y overflow-hidden rounded-2xl border">
        {detail.refusalReasons.map((row, index) => (
          <li key={row.code ?? `${row.reason}-${index}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-dense">
            <span className="text-ink">{row.reason || row.code || "—"}</span>
            <span className="text-ink tabular font-semibold">{countText(row.count)}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-label="Yuklanmoqda">
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="h-56 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}
