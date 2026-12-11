"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { todayIso } from "@/lib/format";
import { LIVE_REFETCH_MS } from "@/lib/live-refetch";
import { queryKeys } from "@/lib/query-keys";

import { addCashReceipt, cancelCashReceipt, fetchIssuePlan, fetchSalesSheet, salesSheetParams, saveCourierDiscount, saveCourierFee, saveCourierOnline } from "./api";
import type { SheetRange } from "./period";

/**
 * Sotuv jadvali. Oldingi davr javobi yangi sana ostida ushlab turilmaydi
 * (`keepPreviousData` yo'q): pul jadvalida eski raqam yangi kun nomi bilan
 * ko'rinmasin — davr yoki filial almashganda skelet chiqadi. Bugun kirgan davr — jonli.
 * `enabled: false` — tanlangan filial tarkibi hali noma'lum (`useBranchFilter`).
 */
export function useSalesSheet(range: SheetRange, salesFilial: string | null = null, sinceSettlement = false, enabled = true) {
  return useQuery({
    queryKey: queryKeys.chiefSalesSheet(salesSheetParams(range, salesFilial, sinceSettlement)),
    queryFn: ({ signal }) => fetchSalesSheet(range, salesFilial, signal, sinceSettlement),
    enabled,
    refetchInterval: range.dateTo >= todayIso() ? LIVE_REFETCH_MS : false,
  });
}

/** Berish rejasi — faqat bugun ochiq jadvalda kerak (`enabled`). */
export function useIssuePlan(date: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.chiefIssuePlan(date),
    queryFn: ({ signal }) => fetchIssuePlan(date, signal),
    enabled,
    refetchInterval: enabled ? LIVE_REFETCH_MS : false,
  });
}

/**
 * Jadvaldagi qo'lda yoziladigan pul (kuryer xizmati, skidka, Click) va «Oldim».
 * «Topshirishi kerak», qarz va ertangi o'tgan qarz serverda qayta hisoblanadi —
 * jadval qayta so'raladi, mutatsiya yangi raqamlar kelguncha «saqlanmoqda»
 * turadi (`onSuccess` va'dasi kutiladi).
 */
function useSheetMutation<TInput, TResult = void>(
  mutationFn: (input: TInput) => Promise<TResult>,
  onError?: (error: Error) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.chiefSalesSheets }),
    onError,
  });
}

/** `onError` — 234-A §2.3: `400` dagi filiallar ro'yxatini kuryer-kun uchun eslab qolish (skidka bilan bir xil). */
export function useSaveCourierFee(onError?: (error: Error) => void) {
  return useSheetMutation(saveCourierFee, onError);
}

/** `onError` — 206 §5: `400` dagi logistikalar ro'yxatini kuryer-kun uchun eslab qolish. */
export function useSaveCourierDiscount(onError?: (error: Error) => void) {
  return useSheetMutation(saveCourierDiscount, onError);
}

export function useSaveCourierOnline(onError?: (error: Error) => void) {
  return useSheetMutation(saveCourierOnline, onError);
}

export function useAddCashReceipt() {
  return useSheetMutation(addCashReceipt);
}

export function useCancelCashReceipt() {
  return useSheetMutation(cancelCashReceipt);
}
