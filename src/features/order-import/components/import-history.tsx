"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileUp, SearchX, Sparkles } from "lucide-react";
import Link from "next/link";

import { Field } from "@/components/kit/field";
import { SelectField } from "@/components/kit/select-field";
import { EmptyView, TableSkeleton } from "@/components/kit/state-views";
import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";
import { ROUTES } from "@/lib/routes";

import { fetchImportHistory } from "../api";
import type { HistoryFilters } from "../api";
import { STATUS_COLOR, STATUS_LABEL } from "../codes";
import { count, money } from "../display";
import { logisticsHint } from "../filials";
import { pageCount } from "../types";
import type { OrderImport } from "../types";
import { useImportFilials } from "../use-import-filials";

import { ImportQueryState } from "./import-state";

const BOX = "border-line bg-surface rounded-2xl border";

/**
 * Yuklashlar tarixi (javob 189 §1.3): faqat o'zi yuklaganlari, yangisi tepada.
 * Filtr — faqat filial (egasi, 2026-12-06: holat va sana kerak emas); u va
 * sahifa URLda. Sahifalash serverda (`count`, `page_size`). Yuklash — faqat
 * filial tanlanganda (`onUpload`), aks holda filial vidjetiga yo'llanadi.
 */
export function ImportHistoryView({
  filters,
  onFilters,
  onOpen,
  onUpload,
}: {
  filters: HistoryFilters;
  onFilters: (next: Partial<HistoryFilters>) => void;
  onOpen: (importId: number) => void;
  onUpload: (() => void) | null;
}) {
  const filials = useImportFilials();
  const selected = filials?.find((filial) => filial.id === filters.filialId) ?? null;
  const history = useQuery({
    queryKey: queryKeys.chiefImportList({ ...filters }),
    queryFn: ({ signal }) => fetchImportHistory(filters, signal),
    placeholderData: keepPreviousData,
  });
  const filtered = filters.filialId !== null;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* 206 §3: tanlangan filial zakazlari qaysi logist doskasiga tushadi. */}
        <Field label="Filial" hint={logisticsHint(selected)}>
          <SelectField
            label="Filial"
            allLabel="Hamma filial"
            value={filters.filialId === null ? null : String(filters.filialId)}
            options={(filials ?? []).map((filial) => ({ value: String(filial.id), label: filial.name, translate: false }))}
            onChange={(value) => onFilters({ filialId: value === null ? null : Number(value), page: 1 })}
          />
        </Field>
      </div>

      <ImportQueryState query={history} skeleton={<TableSkeleton rows={6} className={BOX} />}>
        {(data) =>
          data.items.length === 0 ? (
            filtered ? (
              <EmptyView
                Icon={SearchX}
                title="Filtr bo'yicha yuklash topilmadi"
                description="Filtrni o'zgartiring yoki tozalang."
                action={
                  <Button variant="outline" onClick={() => onFilters({ filialId: null, page: 1 })}>
                    Filtrni tozalash
                  </Button>
                }
                className={BOX}
              />
            ) : (
              <EmptyView
                Icon={FileSpreadsheet}
                title="Hali fayl yuklanmagan"
                description="Filialdan kelgan Excel ro'yxat filial vidjetidagi «Fayl yuklash» bilan yuklanadi — server o'qiydi, siz tasdiqlaysiz."
                action={
                  onUpload ? (
                    <Button onClick={onUpload}>
                      <FileUp />
                      Fayl yuklash
                    </Button>
                  ) : (
                    <Button variant="outline" asChild>
                      <Link href={ROUTES.filials}>Filiallar hisobotiga o&apos;tish</Link>
                    </Button>
                  )
                }
                className={BOX}
              />
            )
          ) : (
            <>
              <ul className={`${BOX} divide-line divide-y overflow-hidden`}>
                {data.items.map((item) => (
                  <li key={item.id}>
                    <HistoryRow item={item} onOpen={() => onOpen(item.id)} />
                  </li>
                ))}
              </ul>
              <Pager
                page={data.page}
                pages={pageCount(data)}
                total={data.count}
                busy={history.isFetching}
                onPage={(page) => onFilters({ page })}
              />
            </>
          )
        }
      </ImportQueryState>
    </div>
  );
}

function HistoryRow({ item, onOpen }: { item: OrderImport; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="hover:bg-subtle focus-visible:bg-subtle flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors focus-visible:outline-none sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="min-w-0 flex-1">
        <p className="text-ink text-dense flex items-center gap-2 font-medium">
          <FileSpreadsheet className="text-ink-faint size-4 shrink-0" aria-hidden />
          <span className="truncate" data-no-translit>
            {item.fileName || `#${item.id}`}
          </span>
        </p>
        <p className="text-ink-muted text-meta mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
          {item.filial ? <span data-no-translit>{item.filial.name}</span> : null}
          {item.at ? <span className="tabular">{formatDateTime(item.at)}</span> : null}
          {item.deliveryDate ? <span>{`Yetkazish: ${dayTitle(item.deliveryDate)}`}</span> : null}
          {item.parser === "ai" ? (
            <span className="inline-flex items-center gap-1">
              <Sparkles className="size-3" aria-hidden />
              AI
            </span>
          ) : item.parser === "template" ? (
            <span>{item.aiFallback ? "Shablon (AI ishlamadi)" : "Shablon"}</span>
          ) : null}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:justify-end">
        <span className="text-ink-muted text-meta tabular">{`Qator: ${count(item.rowsTotal)}`}</span>
        {item.status === "committed" ? (
          <span className="text-ink-muted text-meta tabular">{`Yaratildi: ${count(item.created)} · O'tkazildi: ${count(item.skipped)}`}</span>
        ) : null}
        <span className="text-ink text-dense tabular font-medium">{money(item.totalAmount)}</span>
        {item.status ? (
          <StatusPill label={STATUS_LABEL[item.status]} color={STATUS_COLOR[item.status]} size="sm" />
        ) : (
          <StatusPill label={item.statusRaw || "—"} color="var(--ink-faint)" size="sm" />
        )}
      </div>
    </button>
  );
}

function Pager({
  page,
  pages,
  total,
  busy,
  onPage,
}: {
  page: number;
  pages: number;
  total: number | null;
  busy: boolean;
  onPage: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Sahifalar" className="flex items-center justify-between gap-3">
      <span className="text-ink-muted text-meta tabular">
        {total !== null ? `Jami ${total} ta · ${page}/${pages}-sahifa` : `${page}/${pages}-sahifa`}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1 || busy} onClick={() => onPage(page - 1)}>
          <ChevronLeft />
          Oldingi
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages || busy} onClick={() => onPage(page + 1)}>
          Keyingi
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
