"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { queryKeys } from "@/lib/query-keys";

import { fetchImportDetail, fetchParserStatus } from "./api";
import { isBusyStatus, withRowsUpdate } from "./types";
import type { ImportDetail, RowsUpdate } from "./types";

/** O'qish yoki commit fonda — 2 soniyada bir so'raladi (189 §1.1; bu saytda soket yo'q). */
const POLL_MS = 2_000;

/**
 * Bitta yuklash (ko'rib chiqish). `parsing`/`committing` da o'zi so'rab turadi,
 * boshqa holatda to'xtaydi. Xatoda qayta-qayta urilmaydi (`retry: 1`).
 */
export function useImportDetail(importId: number) {
  return useQuery({
    queryKey: queryKeys.chiefImport(importId),
    queryFn: ({ signal }) => fetchImportDetail(importId, signal),
    refetchInterval: (query) => (isBusyStatus(query.state.data?.status ?? null) ? POLL_MS : false),
    // Fon jarayonida tab yashirin bo'lsa ham holat yangilansin — qaytganda eski «O'qilmoqda» qolmasin.
    refetchIntervalInBackground: true,
    retry: 1,
  });
}

/** `PATCH`/`bulk` javobidagi qator(lar) va `summary` keshga qo'yiladi — butun ro'yxat qayta so'ralmaydi. */
export function useApplyRowsUpdate(importId: number) {
  const queryClient = useQueryClient();
  return useCallback(
    (update: RowsUpdate) => {
      queryClient.setQueryData<ImportDetail>(queryKeys.chiefImport(importId), (detail) =>
        detail ? withRowsUpdate(detail, update) : detail,
      );
    },
    [queryClient, importId],
  );
}

/** Yuklash holati o'zgardi (commit, bekor qilish, undo) — ko'rib chiqish va tarix yangilanadi. */
export function useRefreshImport(importId: number) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chiefImport(importId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.chiefImports });
    // Yaratilgan/bekor qilingan zakazlar bosh kuryer ro'yxatlarida ham.
    void queryClient.invalidateQueries({ queryKey: queryKeys.chiefOrderLists });
  }, [queryClient, importId]);
}

/** AI holati — yuklash oynasi ochilganda; server bermasa `null`. */
export function useParserStatus(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.chiefImportParserStatus,
    queryFn: ({ signal }) => fetchParserStatus(signal),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}
