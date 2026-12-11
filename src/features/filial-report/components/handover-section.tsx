"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HandCoins, LoaderCircle, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { cancelHandover } from "../api";
import { moneyText, ownChainNotStarted } from "../display";
import { handoverFailure } from "../handover";
import type { DrillRange } from "../links";
import type { FilialDetail, FilialHandover } from "../types";
import { HandoverDialog } from "./handover-dialog";

/** «Topshirdim» tugmasi — alohida pul hisobi boshlangan bo'lsa. */
export function HandoverAction({ detail, range }: { detail: FilialDetail; range: DrillRange }) {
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
export function HandoverList({ detail, range }: { detail: FilialDetail; range: DrillRange }) {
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
    <div className="border-line flex flex-col border-t px-4 pt-4 pb-3 sm:px-5">
      <h3 className="text-ink text-body font-semibold">Topshirilgan pul</h3>
      <p className="text-ink-muted text-meta">Davrdagi yozuvlar. Bekor qilish — faqat o&apos;zingiz yozgan va o&apos;sha kuni.</p>
      {detail.handovers.length === 0 ? (
        <p className="text-ink-faint py-3 text-dense">Bu davrda yozuv yo&apos;q</p>
      ) : (
        <ul className="divide-line mt-2 divide-y">
          {detail.handovers.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              {/* 197 B5: bekor qilingan yozuv ro'yxatda qoladi, summaga kirmaydi (server) — chizilgan. */}
              <span className={cn("tabular text-body font-semibold", row.cancelled ? "text-ink-faint line-through" : "text-ok")}>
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
    </div>
  );
}
