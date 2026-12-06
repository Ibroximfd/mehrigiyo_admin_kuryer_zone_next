"use client";

import { useMutation } from "@tanstack/react-query";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api-client";
import { dayTitle } from "@/lib/iso-day";
import { cn } from "@/lib/utils";

import { downloadFilialOrdersExcel } from "../api";
import type { DrillRange } from "../links";
import { ORDERS_EXPORT_KINDS, ORDERS_EXPORT_LABELS, ordersExportErrorText } from "../orders-export";
import type { OrdersExportKind } from "../orders-export";

export type ExportOption = { id: number; code: string; name: string };

/** «Zakazlar Excel» tugmasi — oynani o'zi ochadi. */
export function OrdersExportButton({
  filials,
  complete,
  range,
  className,
}: {
  filials: readonly ExportOption[];
  /** `filials` — hisobotdagi hamma karta (kartalar sahifasi); filial sahifasida — `false`. */
  complete: boolean;
  range: DrillRange;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  if (filials.length === 0) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className={className}>
        <FileSpreadsheet />
        Zakazlar Excel
      </Button>
      {open ? <OrdersExportDialog filials={filials} complete={complete} range={range} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const KIND_HINTS: Record<OrdersExportKind, string> = {
  received: "Davrda sizga kelgan zakazlar — sana tepadagi davrdan",
  undelivered: "Hozir yopilmaganlar: sizda, kuryerda va jarayonda",
};

/**
 * Filial zakazlari Excel'i (hujjat 190 §3): ro'yxat turi va filiallar
 * (bitta yoki bir nechta; sukut — hammasi). Fayl va nomi — serverdan.
 */
function OrdersExportDialog({
  filials,
  complete,
  range,
  onClose,
}: {
  filials: readonly ExportOption[];
  complete: boolean;
  range: DrillRange;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<OrdersExportKind>("received");
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set(filials.map((filial) => filial.id)));
  const selected = filials.filter((filial) => picked.has(filial.id));
  const allPicked = selected.length === filials.length;
  const periodText = range.dateFrom === range.dateTo ? dayTitle(range.dateFrom) : `${dayTitle(range.dateFrom)} — ${dayTitle(range.dateTo)}`;

  const toggle = (id: number) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const download = useMutation({
    mutationFn: () => downloadFilialOrdersExcel({ kind, selected, everyCard: complete && allPicked, range }),
    onSuccess: (fileName) => {
      toast.success("Excel yuklab olindi", { description: fileName });
      onClose();
    },
    onError: (error) => toast.error(ordersExportErrorText(error) ?? errorMessage(error, "Excel faylini yuklab bo'lmadi")),
  });

  return (
    <Dialog open onOpenChange={(next) => (next || download.isPending ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="flex items-center gap-2">
          <FileSpreadsheet className="text-brand size-4" aria-hidden />
          Zakazlar Excel
        </DialogTitle>
        <DialogDescription>Filialga yuboriladigan ro&apos;yxat. Sonlar hisobotdagi bilan bir xil.</DialogDescription>

        <fieldset className="mt-4 flex flex-col gap-1.5" disabled={download.isPending}>
          <legend className="text-ink mb-2 text-dense font-medium">Ro&apos;yxat</legend>
          {ORDERS_EXPORT_KINDS.map((option) => (
            <label
              key={option}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-dense",
                kind === option ? "border-brand bg-brand-soft text-ink" : "border-line text-ink-muted hover:bg-subtle",
              )}
            >
              <input type="radio" name="orders-export-kind" checked={kind === option} onChange={() => setKind(option)} className="accent-brand mt-1" />
              <span className="flex min-w-0 flex-col">
                <span className="font-medium">{ORDERS_EXPORT_LABELS[option]}</span>
                <span className="text-ink-faint text-meta">{KIND_HINTS[option]}</span>
                {option === "received" ? <span className="text-ink-muted tabular text-meta">{periodText}</span> : null}
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className="mt-4 flex flex-col gap-1.5" disabled={download.isPending}>
          <legend className="text-ink mb-2 flex w-full items-center justify-between text-dense font-medium">
            <span>Filiallar</span>
            {filials.length > 1 ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setPicked(allPicked ? new Set() : new Set(filials.map((filial) => filial.id)))}
              >
                {allPicked ? "Hammasini olib tashlash" : "Hammasini tanlash"}
              </Button>
            ) : null}
          </legend>
          <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
            {filials.map((filial) => (
              <label key={filial.id} className="hover:bg-subtle flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-dense">
                <input type="checkbox" checked={picked.has(filial.id)} onChange={() => toggle(filial.id)} className="accent-brand" />
                <span className="text-ink min-w-0 flex-1 truncate" data-no-translit>
                  {filial.name}
                </span>
              </label>
            ))}
          </div>
          {selected.length === 0 ? <p className="text-danger text-meta font-medium">Kamida bitta filialni tanlang</p> : null}
        </fieldset>

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={download.isPending} onClick={onClose}>
            Bekor qilish
          </Button>
          <Button onClick={() => download.mutate()} disabled={download.isPending || selected.length === 0}>
            {download.isPending ? <LoaderCircle className="animate-spin" /> : <FileSpreadsheet />}
            Yuklab olish
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
