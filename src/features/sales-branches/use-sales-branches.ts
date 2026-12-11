"use client";

import { useQuery } from "@tanstack/react-query";
import { parseAsInteger, useQueryStates } from "nuqs";
import { useMemo } from "react";

import { fetchFilialReport } from "@/features/filial-report/api";
import { shownFilialName } from "@/features/filial-report/names";
import type { FilialReport } from "@/features/filial-report/types";
import { useFilialNames } from "@/features/filial-report/use-filial-names";
import { useSalesCenters } from "@/features/sales-centers/use-sales-centers";
import { ApiError } from "@/lib/api-client";
import { isAccessDenied } from "@/lib/api-availability";
import { todayIso } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

import { branchesOf, resolveBranch } from "./branches";
import type { BranchCard } from "./branches";

const cardsOf = (report: FilialReport): BranchCard[] => report.filials.map(({ filial, centerIds }) => ({ filial, centerIds }));

/** Kartalar bu bosh kuryerga yo'q (eski server yoki yopiq) — filtr markazlar ro'yxatidan ishlaydi; boshqa xato — xato. */
function hasNoCards(error: unknown): boolean {
  return isAccessDenied(error) || (error instanceof ApiError && error.code === "endpoint_missing");
}

/**
 * Filial filtri — holat URLda (`?branch=2&center=3`): davr almashsa ham turadi,
 * havola bilan ulashiladi, `FilterMemory` sahifa bo'yicha eslab qoladi. (`filial`
 * kaliti band — «Filiallar hisoboti»da ochiq sahifa, xotiraga yozilmaydi.)
 *
 * Filiallar — «Filiallar hisoboti» kartalari (server hamma logistikani beradi, zakazi
 * bo'lmasa ham, 216 §1.3): ro'yxat davrga bog'liq emas, shuning uchun bugungi
 * kunning keshi. Nomlar — bosh kuryer o'zi qo'ygani (o'sha sahifadagi).
 *
 * `waiting` — tanlov bor, lekin filial tarkibi hali noma'lum (yuklanmoqda yoki
 * xato): jadval so'ralmaydi — hamma filial sonlari filial nomi ostida chiqmasin.
 */
export function useBranchFilter() {
  const [selected, setSelected] = useQueryStates({ branch: parseAsInteger, center: parseAsInteger });
  const { centers } = useSalesCenters();
  const { names } = useFilialNames();
  const today = todayIso();
  const report = useQuery({
    queryKey: queryKeys.chiefFilialReport({ from: today, to: today }),
    queryFn: ({ signal }) => fetchFilialReport({ dateFrom: today, dateTo: today }, signal),
    select: cardsOf,
    staleTime: 10 * 60_000,
    retry: (count, error) => !hasNoCards(error) && count < 2,
  });
  const cards = report.data ?? null;
  const failed = report.isError && cards === null && !hasNoCards(report.error);
  const ready = centers !== null && !report.isPending && !failed;

  const branches = useMemo(
    () => (ready ? branchesOf(cards?.map((card) => ({ ...card, filial: { id: card.filial.id, name: shownFilialName(names, card.filial).name } })) ?? null, centers) : []),
    [ready, cards, centers, names],
  );
  const current = resolveBranch(selected, branches);
  const asked = selected.branch !== null || selected.center !== null;

  return {
    branches,
    current,
    /** Ekrandagi nom: markaz yoki filial; hamma filial — `null`. */
    name: current ? (current.center?.name ?? current.branch.name) : null,
    salesFilial: current?.salesFilial ?? null,
    waiting: asked && !ready,
    failed,
    retry: () => void report.refetch(),
    setBranch: (branch: number | null) => void setSelected({ branch, center: null }),
    setCenter: (branch: number, center: number | null) => void setSelected({ branch, center }),
  };
}

export type BranchFilter = ReturnType<typeof useBranchFilter>;
