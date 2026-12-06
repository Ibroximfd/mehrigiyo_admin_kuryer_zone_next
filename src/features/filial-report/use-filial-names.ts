"use client";

import { useEffect, useState } from "react";

import { readSavedFilters, readUserFilters, writeSavedFilters } from "@/lib/filter-memory";
import { fitsUiPrefsLimit } from "@/lib/ui-prefs";
import { queueUiPrefsPush, startUiPrefsSync } from "@/lib/ui-prefs-sync";
import { useAuthStore } from "@/stores/auth-store";

import { FILIAL_NAMES_KEY, parseFilialNames, serializeFilialNames, withFilialName } from "./names";
import type { FilialNames } from "./names";

/**
 * Filiallarning o'z ekranidagi nomlari — server bilan sinxron (`ui-prefs`,
 * kalit `filial_report.names`): boshqa qurilmada ham shu nom. Server nusxasi
 * kelgach o'qiladi; saqlash 16 KB chegarasidan oshsa — `false`.
 */
export function useFilialNames() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [names, setNames] = useState<FilialNames>({});

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void startUiPrefsSync(userId).finally(() => {
      if (alive) setNames(parseFilialNames(readSavedFilters(userId, FILIAL_NAMES_KEY)));
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  const rename = (filial: { id: number; name: string }, value: string): boolean => {
    if (!userId) return false;
    const next = withFilialName(names, filial, value);
    const raw = serializeFilialNames(next);
    if (!fitsUiPrefsLimit({ ...readUserFilters(userId), [FILIAL_NAMES_KEY]: raw })) return false;
    if (writeSavedFilters(userId, FILIAL_NAMES_KEY, raw)) queueUiPrefsPush(userId, FILIAL_NAMES_KEY);
    setNames(next);
    return true;
  };

  return { names, rename };
}
