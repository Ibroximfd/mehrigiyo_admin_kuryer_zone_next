"use client";

import { useMutation } from "@tanstack/react-query";
import { Ban, BadgeCheck, CircleCheck, CircleMinus, Cpu, Download, Eye, FileCheck2, Info, LoaderCircle, SearchX, Sparkles, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { FilterChips } from "@/components/kit/filter-chips";
import { KeyFigures } from "@/components/kit/key-figures";
import { EmptyView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useRegionsDictionary } from "@/features/zones/use-zones";
import { ApiError, errorCode } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { useLocaleStore } from "@/stores/locale-store";

import { bulkImportRows, cancelImport, commitImport, downloadImportErrors, patchImportRow } from "../api";
import { dropReasonText } from "../codes";
import { commitKeys } from "../commit-key";
import {
  ROW_FILTERS,
  ROW_FILTER_COLOR,
  ROW_FILTER_LABEL,
  bulkIncludePlan,
  count,
  droppedGroups,
  duplicateNotice,
  filterCount,
  hasGuess,
  matchesFilter,
  money,
  needsDuplicateAck,
  placeText,
  pruneUnconfirmed,
  rowsLabel,
  showsFilter,
} from "../display";
import type { RowFilter } from "../display";
import { importErrorText, importFailure } from "../failure";
import { mapUnconfirmedRows } from "../types";
import type { ImportDetail, ImportRow, RowsUpdate } from "../types";
import { useApplyRowsUpdate, useRefreshImport } from "../use-import";

import { ImportRowCard } from "./import-row-card";
import { RowEditDialog } from "./row-edit-dialog";

/** Ekranga bir martada chiqadigan qator — 2000 qatorli faylda ham sahifa og'irlashmasin. */
const CHUNK = 60;

/**
 * Ko'rib chiqish (javob 189 §1.4–1.6): server xulosasi, filtr, qatorlar,
 * ommaviy amal va tasdiq. Har o'zgarishdan keyin server qaytargan qator va
 * `summary` keshga qo'yiladi — sonlarni o'zimiz qayta hisoblamaymiz.
 */
export function ImportReview({ detail }: { detail: ImportDetail }) {
  const apply = useApplyRowsUpdate(detail.id);
  const refresh = useRefreshImport(detail.id);
  const regions = useRegionsDictionary();
  const locale = useLocaleStore((state) => state.locale);

  const [filter, setFilter] = useState<RowFilter>("all");
  const [limit, setLimit] = useState(CHUNK);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [unconfirmed, setUnconfirmed] = useState<ReadonlySet<number>>(new Set());
  const [reasons, setReasons] = useState<Record<number, string[]>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [duplicateRow, setDuplicateRow] = useState<ImportRow | null>(null);
  // Ommaviy kiritishda takrorlar bor — bitta tasdiq (192 §4.4): qatorlar va takrorlar soni.
  const [bulkDuplicates, setBulkDuplicates] = useState<{ rows: number[]; duplicates: number } | null>(null);
  const [pendingRow, setPendingRow] = useState<number | null>(null);
  const [confirmCommit, setConfirmCommit] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const onUpdate = (update: RowsUpdate) => {
    apply(update);
    setUnconfirmed((current) => pruneUnconfirmed(current, update.rows));
  };
  const onFailure = (error: unknown, fallback: string) => {
    const failure = importFailure(error, [], fallback);
    toast.error(failure.message ?? fallback);
    if (failure.stale) refresh();
  };

  const rowPatch = useMutation({
    mutationFn: ({ row, body }: { row: number; body: Record<string, unknown> }) => patchImportRow(detail.id, row, body),
    onMutate: ({ row }) => setPendingRow(row),
    onSuccess: onUpdate,
    onError: (error) => onFailure(error, "Qatorni saqlashda xatolik"),
    onSettled: () => setPendingRow(null),
  });

  const bulk = useMutation({
    mutationFn: (body: { rows: number[]; include: boolean } | { rows: number[]; confirm: true }) => bulkImportRows(detail.id, body),
    onSuccess: (update) => {
      onUpdate(update);
      setSelected(new Set());
      toast.success("Saqlandi");
    },
    onError: (error) => onFailure(error, "Qatorlarni saqlashda xatolik"),
  });

  const commit = useMutation({
    mutationFn: () => commitImport(detail.id, commitKeys.keyFor(detail.id)),
    onSuccess: (result) => {
      setConfirmCommit(false);
      if (result.kind === "done") {
        toast.success("Zakazlar yaratildi", {
          description: result.counts
            ? `Yaratildi: ${count(result.counts.created)} · O'tkazildi: ${count(result.counts.skipped)}`
            : undefined,
        });
      } else {
        toast.info("Zakazlar fonda yaratilmoqda — natija shu sahifada chiqadi");
      }
      refresh();
    },
    onError: (error) => {
      commitKeys.settle(detail.id, error);
      setConfirmCommit(false);
      if (errorCode(error) === "unconfirmed_rows") {
        const parsed = mapUnconfirmedRows(error instanceof ApiError ? error.data : null);
        setUnconfirmed(new Set(parsed.rows));
        setReasons(parsed.reasons);
        setFilter("unconfirmed");
        setLimit(CHUNK);
        toast.error("Tasdiqlanmagan qatorlar bor", {
          description: "Ular ro'yxatda ochildi — taxminiy mahsulot va shubhali summani tasdiqlab, qayta bosing.",
          // Pastdagi «Zakazlarni yaratish» tugmasini yopmasin (E2E 21).
          position: "top-center",
        });
        return;
      }
      if (!(error instanceof ApiError) || error.status === undefined || error.status >= 500) {
        // Javob kelmadi yoki server yiqildi — kalit saqlanadi, qayta bosish zakazni ikki marta yaratmaydi.
        toast.error("Server javobi kelmadi", {
          description: "Qayta bosing — zakazlar ikki marta yaratilmaydi. Holat tekshirilmoqda.",
        });
        refresh();
        return;
      }
      onFailure(error, "Zakazlarni yaratishda xatolik");
    },
  });

  const cancel = useMutation({
    mutationFn: () => cancelImport(detail.id),
    onSuccess: () => {
      setConfirmCancel(false);
      toast.success("Yuklash yopildi — zakaz yaratilmadi");
      refresh();
    },
    onError: (error) => {
      setConfirmCancel(false);
      onFailure(error, "Yuklashni yopishda xatolik");
    },
  });

  const errorsFile = useMutation({
    mutationFn: () => downloadImportErrors(detail.id),
    onSuccess: (name) => toast.success("Xatolar fayli yuklab olindi", { description: name }),
    onError: (error) => toast.error(importErrorText(error, "Xatolar faylini yuklab bo'lmadi")),
  });

  const rowsBusy = rowPatch.isPending || bulk.isPending || commit.isPending || cancel.isPending;
  const visible = detail.rows.filter((row) => matchesFilter(row, filter, unconfirmed));
  const shown = visible.slice(0, limit);
  const allVisibleSelected = visible.length > 0 && visible.every((row) => selected.has(row.row));
  const selectedRows = detail.rows.filter((row) => selected.has(row.row));
  const selectedGuess = selectedRows.some(hasGuess);
  const editingRow = editing === null ? null : (detail.rows.find((row) => row.row === editing) ?? null);
  const summary = detail.summary;

  const changeFilter = (next: RowFilter) => {
    setFilter(next);
    setLimit(CHUNK);
  };
  const toggleSelect = (row: number, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(row);
      else next.delete(row);
      return next;
    });
  const toggleInclude = (row: ImportRow, include: boolean) => {
    // Takror qatorni qayta kiritish — «ko'rdim, baribir yarat» (189 §1.5): avval so'raladi.
    if (include && needsDuplicateAck(row)) {
      setDuplicateRow(row);
      return;
    }
    rowPatch.mutate({ row: row.row, body: { include } });
  };
  const bulkInclude = (include: boolean) => {
    const plan = bulkIncludePlan(selectedRows, include);
    if (plan.rows.length === 0) return;
    // Takrorlar ham ommaviy kiritiladi — server `duplicate_ack` qo'yadi (192 §4.4), avval bitta tasdiq.
    if (plan.duplicates > 0) {
      setBulkDuplicates(plan);
      return;
    }
    bulk.mutate({ rows: plan.rows, include });
  };

  const filterOptions = ROW_FILTERS.filter((value) => showsFilter(value, summary, unconfirmed.size)).map((value) => ({
    value,
    label: ROW_FILTER_LABEL[value],
    color: ROW_FILTER_COLOR[value],
    count: filterCount(summary, value, unconfirmed.size),
  }));

  return (
    <div className="flex flex-col gap-4">
      {summary ? (
        <KeyFigures
          items={[
            { label: "Qatorlar (zakaz)", value: count(summary.total) },
            { label: "Zakaz bo'ladi", value: count(summary.included), tone: "ok" },
            { label: "Ogohlantirish", value: count(summary.warning), tone: summary.warning ? "warn" : "default" },
            { label: "Xato", value: count(summary.error), tone: summary.error ? "warn" : "default" },
            { label: "Takror", value: count(summary.duplicates), tone: summary.duplicates ? "warn" : "default" },
            { label: "Summa", value: money(summary.totalAmount), hint: "Kiritilgan va xatosiz qatorlar" },
          ]}
        />
      ) : null}
      {summary?.resolvedBy ? <ResolvedByNote counts={summary.resolvedBy} onReview={() => changeFilter("manual")} /> : null}
      <DroppedRowsNote rows={detail.droppedRows} />

      {unconfirmed.size > 0 ? (
        <p role="alert" className="bg-danger-soft text-danger text-dense flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3.5 py-2.5 font-medium">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            {`Tasdiqlanmagan qatorlar: ${detail.rows
              .filter((row) => unconfirmed.has(row.row))
              .map(rowsLabel)
              .join(", ")}. Taxminiy mahsulotni yoki shubhali summani tasdiqlang.`}
          </span>
          {filter !== "unconfirmed" ? (
            <Button size="sm" variant="outline" onClick={() => changeFilter("unconfirmed")}>
              Ko&apos;rsatish
            </Button>
          ) : null}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips label="Qatorlar filtri" options={filterOptions} value={filter} onChange={changeFilter} />
        <Button variant="outline" size="sm" disabled={errorsFile.isPending} onClick={() => errorsFile.mutate()}>
          {errorsFile.isPending ? <LoaderCircle className="animate-spin" /> : <Download />}
          Xatolar fayli
        </Button>
      </div>

      {visible.length > 0 ? (
        <div className="border-line bg-surface flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-3.5 py-2">
          <label className="text-ink text-dense flex cursor-pointer items-center gap-2">
            <Checkbox
              checked={allVisibleSelected}
              onCheckedChange={(next) =>
                setSelected(next === true ? new Set(visible.map((row) => row.row)) : new Set())
              }
            />
            Ko&apos;rinayotganlarni tanlash
          </label>
          {selected.size > 0 ? (
            <>
              <span className="text-ink-muted text-meta tabular">{`Tanlandi: ${selected.size}`}</span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={rowsBusy} onClick={() => bulkInclude(true)}>
                  <CircleCheck />
                  Kiritish
                </Button>
                <Button size="sm" variant="outline" disabled={rowsBusy} onClick={() => bulkInclude(false)}>
                  <CircleMinus />
                  Chiqarib tashlash
                </Button>
                {selectedGuess ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={rowsBusy}
                    onClick={() => bulk.mutate({ rows: selectedRows.filter(hasGuess).map((row) => row.row), confirm: true })}
                  >
                    <BadgeCheck />
                    Taxminiy mahsulotni tasdiqlash
                  </Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                  Tanlovni bekor qilish
                </Button>
              </div>
              {selectedGuess ? (
                <p className="text-ink-faint text-meta basis-full">
                  Ommaviy tasdiq faqat taxminiy mahsulotni tasdiqlaydi: shubhali summani tasdiqlamaydi va mahsulot mosligini
                  eslab qolmaydi. Moslik eslab qolinishi uchun mahsulotni qatorni ochib tanlang.
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {detail.rows.length === 0 ? (
        <EmptyView
          Icon={FileCheck2}
          title="Faylda zakaz qatori topilmadi"
          description="Server fayldan birorta ham qator o'qimadi. Faylni tekshirib qayta yuklang."
          className="border-line bg-surface rounded-2xl border"
        />
      ) : visible.length === 0 ? (
        <EmptyView
          Icon={SearchX}
          title="Bu filtrda qator yo'q"
          action={
            <Button variant="outline" onClick={() => changeFilter("all")}>
              Hammasini ko&apos;rsatish
            </Button>
          }
          className="border-line bg-surface rounded-2xl border"
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((row) => (
            <li key={row.row}>
              <ImportRowCard
                row={row}
                place={placeText(regions.data, row, locale)}
                selected={selected.has(row.row)}
                busy={pendingRow === row.row || bulk.isPending}
                unconfirmedReasons={unconfirmed.has(row.row) ? (reasons[row.row] ?? []) : null}
                onSelect={(on) => toggleSelect(row.row, on)}
                onToggleInclude={(include) => toggleInclude(row, include)}
                onEdit={() => setEditing(row.row)}
                onAcceptPhone={(phone) => rowPatch.mutate({ row: row.row, body: { phone } })}
                onConfirmAmount={() => rowPatch.mutate({ row: row.row, body: { confirm_amount: true } })}
              />
            </li>
          ))}
        </ul>
      )}
      {visible.length > shown.length ? (
        <Button variant="outline" className="self-center" onClick={() => setLimit((current) => current + CHUNK)}>
          Yana ko&apos;rsatish
        </Button>
      ) : null}

      <div className="border-line bg-surface/95 sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 backdrop-blur">
        <p className="text-ink-muted text-dense min-w-0 flex-1">
          {summary ? (
            <>
              <span className="tabular">{`Zakaz bo'ladi: ${count(summary.included)}`}</span>
              {" · "}
              <span className="text-ink tabular font-semibold">{money(summary.totalAmount)}</span>
            </>
          ) : (
            "Kiritilgan va xatosiz qatorlar zakaz bo'ladi"
          )}
        </p>
        <Button variant="ghost" disabled={rowsBusy} onClick={() => setConfirmCancel(true)}>
          <Ban />
          Yuklashni yopish
        </Button>
        <Button disabled={rowsBusy} onClick={() => setConfirmCommit(true)}>
          {commit.isPending ? <LoaderCircle className="animate-spin" /> : <FileCheck2 />}
          Zakazlarni yaratish
        </Button>
      </div>

      {editingRow ? (
        <RowEditDialog importDetail={detail} row={editingRow} onClose={() => setEditing(null)} onSaved={onUpdate} />
      ) : null}

      <ConfirmDialog
        open={duplicateRow !== null}
        onOpenChange={(next) => (next ? null : setDuplicateRow(null))}
        title="Takror zakaz yaratilsinmi?"
        description={duplicateNotice(duplicateRow?.duplicateOf ?? null)}
        consequence="Kiritsangiz, ikkinchi zakaz yaratiladi. Faqat mijoz haqiqatan qayta buyurtma bergan bo'lsa kiriting."
        confirmLabel="Baribir kiritish"
        isPending={rowPatch.isPending}
        onConfirm={() => {
          if (!duplicateRow) return;
          rowPatch.mutate({ row: duplicateRow.row, body: { include: true } }, { onSettled: () => setDuplicateRow(null) });
        }}
      />
      <ConfirmDialog
        open={bulkDuplicates !== null}
        onOpenChange={(next) => (next || bulk.isPending ? null : setBulkDuplicates(null))}
        title="Takror qatorlar ham kiritilsinmi?"
        description={`Tanlanganlar ichida ${bulkDuplicates?.duplicates ?? 0} ta takror qator bor: shu mijozga shu mahsulotlar bilan zakaz allaqachon bor.`}
        consequence="Kiritsangiz, ular uchun ham ikkinchi zakaz yaratiladi. Faqat mijozlar haqiqatan qayta buyurtma bergan bo'lsa kiriting."
        confirmLabel="Baribir kiritish"
        isPending={bulk.isPending}
        onConfirm={() => {
          if (!bulkDuplicates) return;
          bulk.mutate({ rows: bulkDuplicates.rows, include: true }, { onSettled: () => setBulkDuplicates(null) });
        }}
      />
      <ConfirmDialog
        open={confirmCommit}
        onOpenChange={(next) => (commit.isPending ? null : setConfirmCommit(next))}
        title="Zakazlar yaratilsinmi?"
        description="Kiritilgan va xatosiz qatorlar zakaz bo'ladi va sizga «Kelganlar» ga tushadi."
        consequence="Yaratilgandan keyin 24 soat ichida bekor qilish mumkin — kuryerga berilgan zakaz qoladi."
        confirmLabel="Yaratish"
        isPending={commit.isPending}
        onConfirm={() => {
          if (!commit.isPending) commit.mutate();
        }}
      />
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={(next) => (cancel.isPending ? null : setConfirmCancel(next))}
        title="Yuklashni yopasizmi?"
        description="Bu fayldan zakaz yaratilmaydi, tuzatishlaringiz saqlanmaydi. Yuklash tarixda «Yopilgan» bo'lib qoladi."
        confirmLabel="Yopish"
        isPending={cancel.isPending}
        onConfirm={() => cancel.mutate()}
      />
    </div>
  );
}

/**
 * Fayldan jim tashlangan qatorlar (197 §2, A7): sarlavha, ustun nomlari, «Jami»
 * va bo'sh qator — karta emas, «Qatorlar» soniga kirmaydi. Yig'iq: ochilsa
 * sabab bo'yicha qator raqamlari. Kalit kelmasa (eski server) — chizilmaydi.
 */
/**
 * Qatorlarni kim hal qildi (201 A): dastur · AI · bosh kuryer ko'rishi kerak.
 * Sonlar serverdan; «Ko'rib chiqing» bo'lsa — filtrga bir bosishda o'tadi.
 */
function ResolvedByNote({
  counts,
  onReview,
}: {
  counts: NonNullable<NonNullable<ImportDetail["summary"]>["resolvedBy"]>;
  onReview: () => void;
}) {
  const manual = counts.manualNeeded ?? 0;
  return (
    <div className="border-line bg-surface text-dense flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-3.5 py-2.5">
      <span className="text-ink-muted">Qanday aniqlandi</span>
      <span className="text-ink inline-flex items-center gap-1.5">
        <Cpu className="text-ok size-4" aria-hidden />
        <span>Dastur</span>
        <span className="tabular font-semibold">{count(counts.code)}</span>
      </span>
      <span className="text-ink inline-flex items-center gap-1.5">
        <Sparkles className="text-info size-4" aria-hidden />
        <span>AI</span>
        <span className="tabular font-semibold">{count(counts.ai)}</span>
      </span>
      <span className={cn("inline-flex items-center gap-1.5", manual > 0 ? "text-warn" : "text-ink")}>
        <Eye className="size-4" aria-hidden />
        <span>Ko&apos;rib chiqing</span>
        <span className="tabular font-semibold">{count(counts.manualNeeded)}</span>
      </span>
      {manual > 0 ? (
        <Button size="sm" variant="outline" className="ml-auto" onClick={onReview}>
          Ko&apos;rsatish
        </Button>
      ) : null}
    </div>
  );
}

function DroppedRowsNote({ rows }: { rows: ImportDetail["droppedRows"] }) {
  if (rows.length === 0) return null;
  return (
    <details className="text-ink-muted text-meta">
      <summary className="hover:text-ink flex cursor-pointer items-center gap-1.5 select-none">
        <Info className="size-3.5 shrink-0" aria-hidden />
        <span className="tabular">{`Faylda ${rows.length} qator tashlab yuborildi — zakaz emas`}</span>
      </summary>
      <ul className="mt-1 flex flex-col gap-0.5 pl-5">
        {droppedGroups(rows).map((group) => (
          <li key={group.reason}>
            <span>{dropReasonText(group.reason)}</span>
            {": "}
            <span className="tabular">{group.rows.join(", ")}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
