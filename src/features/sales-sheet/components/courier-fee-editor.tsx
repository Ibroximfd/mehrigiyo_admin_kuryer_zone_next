"use client";

import type { LogisticsRef } from "@/lib/logistics";

import type { CourierCash } from "../cash";
import { feeEntry, feeErrorText, feeLogistics, feeNoteOf } from "../fee";
import type { CourierFee, CourierRef } from "../types";
import { useCourierDayLogistics } from "../use-courier-day-logistics";
import { useSaveCourierFee } from "../use-sales-sheet";
import { LogisticsEntryEditor } from "./logistics-entry-editor";

/**
 * Kuryer xizmati (hujjat 83 §3) — bosh kuryer o'zi yozadi. 234-A §2.1 dan kuryer + kun +
 * filial = bitta yozuv: «Hammasi»da kuryer ikki va ko'p filialda ishlagan bo'lsa avval
 * filial tanlanadi (`feeLogistics`); bitta filialda — tanlovsiz, server o'zi tanlaydi;
 * server baribir `400` va ro'yxat bersa — ro'yxat eslab qolinadi, tanlagich chiqadi.
 * `fixed` — filial tanlangan jadval (`cash_logistics`): xizmat shu filialniki va shu filialga.
 * «Topshiradi» serverda qayta hisoblanadi (`AmountEditor`).
 */
export function CourierFeeEditor({
  courier,
  date,
  fee,
  cash,
  fixed = null,
}: {
  courier: CourierRef;
  date: string;
  fee: CourierFee | null;
  cash: CourierCash | null;
  fixed?: LogisticsRef | null;
}) {
  const day = useCourierDayLogistics(courier.id, date, "fee");
  const save = useSaveCourierFee(day.rememberFrom);
  return (
    <LogisticsEntryEditor
      choices={feeLogistics(cash, fee, day.known)}
      fixed={fixed}
      entry={feeEntry(fee)}
      total={fee?.amount ?? 0}
      mutation={save}
      label={`${courier.fullName}: kuryer xizmati, so'm`}
      // Izoh bu yerda tahrirlanmaydi — bor izoh summa bilan birga qayta yuboriladi (yo'qolmasin).
      toInput={(amount, logistics) => ({ courierId: courier.id, date, amount, note: feeNoteOf(fee, logistics), logisticsId: logistics?.id ?? null })}
      successText={(amount, logistics) => {
        const text = amount === null ? `${courier.fullName}: kuryer xizmati o'chirildi` : `${courier.fullName}: kuryer xizmati saqlandi`;
        return logistics && !fixed ? `${text} — ${logistics.name}` : text;
      }}
      errorText={feeErrorText}
      hint={fee?.note || "so'm, o'zingiz yozasiz"}
      hintIsUserText={Boolean(fee?.note)}
    />
  );
}
