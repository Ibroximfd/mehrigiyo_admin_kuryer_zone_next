"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Download, Inbox, LoaderCircle, Undo2 } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { KeyFigures, Section } from "@/components/kit/key-figures";
import { EmptyView, ErrorView, TableSkeleton } from "@/components/kit/state-views";
import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { OrderDetailSheet } from "@/features/chief/components/order-detail-sheet";
import { orderStatusInfo } from "@/features/orders/types";
import type { LogistOrder } from "@/features/orders/types";
import { formatDateTime, formatSom } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

import { downloadImportErrors, fetchImportOrders, undoImport } from "../api";
import { keptReasonText, leadOutcomeText, skipCodeText } from "../codes";
import { count, money, rowsLabel } from "../display";
import { importErrorText } from "../failure";
import type { ImportDetail, UndoResult } from "../types";
import { useRefreshImport } from "../use-import";

const BOX = "border-line bg-surface rounded-2xl border";
const NOOP = () => undefined;

/**
 * Natija (javob 189 §1.6–1.7): server sonlari, yaratilgan zakazlar (hozirgi
 * holati bilan, `chief/orders/?import_id=`), o'tkazilgan qatorlar va sababi,
 * xatolar fayli, 24 soatlik bekor qilish va uning natijasi.
 */
export function CommitResultView({ detail }: { detail: ImportDetail }) {
  const [undoResult, setUndoResult] = useState<UndoResult | null>(null);
  const shownUndo = undoResult ?? detail.undoResult;
  const errorsFile = useMutation({
    mutationFn: () => downloadImportErrors(detail.id),
    onSuccess: (name) => toast.success("Xatolar fayli yuklab olindi", { description: name }),
    onError: (error) => toast.error(importErrorText(error, "Xatolar faylini yuklab bo'lmadi")),
  });

  return (
    <div className="flex flex-col gap-5">
      <KeyFigures
        items={[
          { label: "Zakaz yaratildi", value: count(detail.counts?.created ?? detail.created), tone: "ok" },
          {
            label: "O'tkazildi",
            value: count(detail.counts?.skipped ?? detail.skipped),
            tone: (detail.counts?.skipped ?? detail.skipped) ? "warn" : "default",
          },
          { label: "Summa", value: money(detail.totalAmount) },
          { label: "Tasdiqlangan", value: detail.committedAt ? formatDateTime(detail.committedAt) : "—" },
        ]}
      />

      <UndoPanel detail={detail} onDone={setUndoResult} />
      {shownUndo ? <UndoResultView result={shownUndo} /> : null}

      <ImportOrders detail={detail} />

      {detail.skippedRows.length > 0 ? (
        <Section
          title="O'tkazilgan qatorlar"
          description="Bu qatorlardan zakaz yaratilmadi. Xatolar faylini filialga qaytarib tuzattirish mumkin."
          action={
            <Button variant="outline" size="sm" disabled={errorsFile.isPending} onClick={() => errorsFile.mutate()}>
              {errorsFile.isPending ? <LoaderCircle className="animate-spin" /> : <Download />}
              Xatolar fayli
            </Button>
          }
        >
          <ul className={`${BOX} divide-line divide-y`}>
            {detail.skippedRows.map((skipped) => (
              <li key={skipped.row} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                <span className="text-ink text-dense tabular w-24 shrink-0 font-medium">
                  {rowsLabel({ row: skipped.row, fileRows: [] })}
                </span>
                <span className="text-ink-muted text-dense">{skipCodeText(skipped.code)}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

/** 24 soatlik bekor qilish (189 §1.7) — qayta chaqirish mumkin (kuryerdan qaytarib olingandan keyin). */
function UndoPanel({ detail, onDone }: { detail: ImportDetail; onDone: (result: UndoResult | null) => void }) {
  const refresh = useRefreshImport(detail.id);
  const [confirm, setConfirm] = useState(false);
  const undo = useMutation({
    mutationFn: () => undoImport(detail.id),
    onSuccess: (result) => {
      setConfirm(false);
      onDone(result);
      toast.success("Yuklash bekor qilindi", {
        description: result?.counts
          ? `Bekor qilindi: ${count(result.counts.cancelled)} · Qoldi: ${count(result.counts.kept)}`
          : undefined,
      });
      refresh();
    },
    onError: (error) => {
      setConfirm(false);
      toast.error(importErrorText(error, "Yuklashni bekor qilishda xatolik"));
      refresh();
    },
  });

  if (!detail.undo.available) {
    if (detail.undo.done) {
      return <p className="text-ink-muted text-dense">Bu yuklash bekor qilingan. Qolgan zakazlarni odatdagidek boshqarasiz.</p>;
    }
    return (
      <p className="text-ink-faint text-meta">
        Bekor qilib bo&apos;lmaydi: 24 soatlik muddat tugagan yoki bekor qilsa bo&apos;ladigan zakaz qolmagan.
      </p>
    );
  }

  return (
    <div className="bg-subtle flex flex-wrap items-center gap-3 rounded-xl px-4 py-3">
      <p className="text-ink-muted text-dense min-w-0 flex-1">
        {detail.undo.until
          ? `Xato yuklangan bo'lsa, ${formatDateTime(detail.undo.until)} gacha bekor qilish mumkin.`
          : "Xato yuklangan bo'lsa, 24 soat ichida bekor qilish mumkin."}
      </p>
      <Button variant="outline" size="sm" disabled={undo.isPending} onClick={() => setConfirm(true)}>
        <Undo2 />
        Yuklashni bekor qilish
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={(next) => (undo.isPending ? null : setConfirm(next))}
        title="Yuklash bekor qilinsinmi?"
        description="Kuryerga berilmagan ochiq zakazlar bekor qilinadi. Bu atkaz va bekor statistikasiga kirmaydi."
        consequence="Kuryerga berilgan, yopilgan yoki natijasi bor zakaz qoladi. Shu yuklash yaratgan tarixsiz lid o'chiriladi, avvaldan bor lid avvalgi joyiga qaytadi."
        confirmLabel="Bekor qilish"
        cancelLabel="Yopish"
        isPending={undo.isPending}
        onConfirm={() => {
          if (!undo.isPending) undo.mutate();
        }}
      />
    </div>
  );
}

function UndoResultView({ result }: { result: UndoResult }) {
  return (
    <Section
      title="Bekor qilish natijasi"
      description={
        result.counts ? `Bekor qilindi: ${count(result.counts.cancelled)} · Qoldi: ${count(result.counts.kept)}` : undefined
      }
    >
      <ul className={`${BOX} divide-line divide-y`}>
        {result.cancelled.map((item) => (
          <li key={`c-${item.row}-${item.orderId}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
            <span className="text-ink text-dense tabular w-24 shrink-0 font-medium">{rowsLabel({ row: item.row, fileRows: [] })}</span>
            <span className="text-ink text-dense tabular" data-no-translit>
              {item.orderNumber || item.orderId}
            </span>
            <StatusPill label="Bekor qilindi" color="var(--ink-faint)" size="sm" />
            {leadOutcomeText(item.lead) ? <span className="text-ink-muted text-meta">{leadOutcomeText(item.lead)}</span> : null}
          </li>
        ))}
        {result.kept.map((item) => (
          <li key={`k-${item.row}-${item.orderId}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
            <span className="text-ink text-dense tabular w-24 shrink-0 font-medium">{rowsLabel({ row: item.row, fileRows: [] })}</span>
            <span className="text-ink text-dense tabular" data-no-translit>
              {item.orderNumber || item.orderId}
            </span>
            <StatusPill label="Qoldi" color="var(--warn)" size="sm" />
            <span className="text-ink-muted text-meta">{keptReasonText(item.reason)}</span>
          </li>
        ))}
        {result.cancelled.length === 0 && result.kept.length === 0 ? (
          <li className="text-ink-muted text-dense px-4 py-3">Bekor qilinadigan zakaz topilmadi.</li>
        ) : null}
      </ul>
    </Section>
  );
}

/** Shu yuklashdan yaratilgan zakazlar — hozirgi holati bilan; bosilsa to'liq detal. */
function ImportOrders({ detail }: { detail: ImportDetail }) {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useQueryState("order", parseAsString);
  const orders = useQuery({
    queryKey: queryKeys.chiefImportOrders(detail.id, page),
    queryFn: ({ signal }) => fetchImportOrders(detail.id, page, signal),
    placeholderData: keepPreviousData,
  });
  // Himoya: server `import_id` ni tanimasa ham boshqa zakaz aralashmasin (`import` kaliti 189 §2 da bor).
  const list = (orders.data?.orders ?? []).filter((order) => order.importRef?.id === detail.id);
  const rowOf = new Map(detail.createdOrders.map((created) => [created.orderId, created.row]));

  return (
    <Section
      title="Yaratilgan zakazlar"
      description={
        orders.data?.count !== null && orders.data?.count !== undefined
          ? `Jami ${orders.data.count} ta · hozirgi holati bilan`
          : "Hozirgi holati bilan — bosilsa to'liq ma'lumot"
      }
    >
      {orders.isPending ? (
        <TableSkeleton rows={4} className={BOX} />
      ) : orders.isError && !orders.data ? (
        detail.createdOrders.length > 0 ? (
          <CreatedFallback detail={detail} onOpen={(id) => void setOpenId(id)} />
        ) : (
          <ErrorView
            message={importErrorText(orders.error, "Zakazlarni yuklashda xatolik")}
            onRetry={() => void orders.refetch()}
            className={BOX}
          />
        )
      ) : list.length === 0 ? (
        detail.createdOrders.length > 0 ? (
          <CreatedFallback detail={detail} onOpen={(id) => void setOpenId(id)} />
        ) : (
          <EmptyView Icon={Inbox} title="Zakaz yaratilmadi" description="Hamma qator o'tkazib yuborilgan." className={BOX} />
        )
      ) : (
        <>
          <ul className={`${BOX} divide-line divide-y overflow-hidden`}>
            {list.map((order) => (
              <OrderLine
                key={order.id}
                order={order}
                row={order.importRef?.row ?? rowOf.get(order.id) ?? null}
                onOpen={() => void setOpenId(order.id)}
              />
            ))}
          </ul>
          {page > 1 || orders.data?.hasMore ? (
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || orders.isFetching} onClick={() => setPage(page - 1)}>
                <ChevronLeft />
                Oldingi
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!orders.data?.hasMore || orders.isFetching}
                onClick={() => setPage(page + 1)}
              >
                Keyingi
                <ChevronRight />
              </Button>
            </div>
          ) : null}
        </>
      )}
      <OrderDetailSheet
        orderId={openId}
        fallback={list.find((order) => order.id === openId) ?? null}
        canDispatch={false}
        regions={[]}
        onClose={() => void setOpenId(null)}
        onAssign={NOOP}
        onAttach={NOOP}
      />
    </Section>
  );
}

function OrderLine({ order, row, onOpen }: { order: LogistOrder; row: number | null; onOpen: () => void }) {
  const status = orderStatusInfo(order.status);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="hover:bg-subtle focus-visible:bg-subtle flex w-full flex-col gap-1 px-4 py-2.5 text-left transition-colors focus-visible:outline-none"
      >
        {/* Ism to'liq o'qilsin (telefonda qisqarmasin) — raqam va holat ikkinchi qatorda (E2E 48). */}
        <span className="flex w-full items-start gap-3">
          <span className="text-ink text-dense min-w-0 flex-1 font-medium break-words" data-no-translit>
            {order.client.fullName}
          </span>
          <span className="text-ink text-dense tabular shrink-0 font-semibold">{formatSom(order.payableAmount)}</span>
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {row !== null ? <span className="text-ink-faint text-meta tabular">{rowsLabel({ row, fileRows: [] })}</span> : null}
          <span className="text-ink-muted text-meta tabular" data-no-translit>
            {order.orderNumber}
          </span>
          <StatusPill label={status.label} color={status.color} size="sm" />
        </span>
      </button>
    </li>
  );
}

/** Ro'yxat so'rovi ishlamasa — commit javobidagi qator → zakaz raqami. */
function CreatedFallback({ detail, onOpen }: { detail: ImportDetail; onOpen: (orderId: string) => void }) {
  return (
    <ul className={`${BOX} divide-line divide-y overflow-hidden`}>
      {detail.createdOrders.map((created) => (
        <li key={`${created.row}-${created.orderId}`}>
          <button
            type="button"
            disabled={!created.orderId}
            onClick={() => onOpen(created.orderId)}
            className="hover:bg-subtle flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors disabled:cursor-default"
          >
            <span className="text-ink-faint text-meta tabular w-24 shrink-0">{rowsLabel({ row: created.row, fileRows: [] })}</span>
            <span className="text-ink text-dense tabular font-semibold" data-no-translit>
              {created.orderNumber || created.orderId || "—"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
