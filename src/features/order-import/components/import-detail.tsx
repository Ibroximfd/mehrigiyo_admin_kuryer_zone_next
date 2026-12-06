"use client";

import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, Ban, Download, FileSpreadsheet, FileUp, LoaderCircle, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { EmptyView } from "@/components/kit/state-views";
import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";

import { cancelImport, downloadImportFile, downloadTemplate } from "../api";
import { STATUS_COLOR, STATUS_LABEL, failureHelp, readModeText } from "../codes";
import { count, secondsText } from "../display";
import { importErrorText } from "../failure";
import type { ImportDetail } from "../types";
import { useImportDetail, useRefreshImport } from "../use-import";

import { CommitResultView } from "./commit-result";
import { ImportQueryState } from "./import-state";
import { ImportReview } from "./import-review";

const BOX = "border-line bg-surface rounded-2xl border";

/**
 * Bitta yuklash (javob 189 §1.3–1.7): bosh qism va holatga qarab tana —
 * o'qilmoqda (progress) · o'qib bo'lmadi (sabab + keyingi qadam) · ko'rib
 * chiqish · zakazlar yaratilmoqda · natija va bekor qilish · yopilgan.
 */
export function ImportDetailView({
  importId,
  onBack,
  onReupload,
}: {
  importId: number;
  onBack: () => void;
  onReupload: (filialId: number | null) => void;
}) {
  const detail = useImportDetail(importId);
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" onClick={onBack} className="self-start">
        <ArrowLeft />
        Yuklashlar
      </Button>
      <ImportQueryState
        query={detail}
        skeleton={<DetailSkeleton />}
        notFoundAction={
          <Button variant="outline" onClick={onBack}>
            Yuklashlar ro&apos;yxatiga
          </Button>
        }
      >
        {(data) => (
          <div className="flex flex-col gap-4">
            <DetailHeader detail={data} />
            <DetailBody detail={data} onReupload={onReupload} />
          </div>
        )}
      </ImportQueryState>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <Skeleton className="h-28 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DetailHeader({ detail }: { detail: ImportDetail }) {
  const file = useMutation({
    mutationFn: () => downloadImportFile(detail.id, detail.fileName),
    onError: (error) => toast.error(importErrorText(error, "Asl faylni yuklab bo'lmadi")),
  });
  const before = detail.sameFileImport;
  const readText = readModeText(detail.parser, detail.readMode);

  return (
    <section className={`${BOX} flex flex-col gap-3 px-4 py-4 sm:px-5`}>
      <div className="flex flex-wrap items-start gap-3">
        <span className="bg-subtle rounded-xl p-2.5" aria-hidden>
          <FileSpreadsheet className="text-ink-muted size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-ink text-lg2 truncate font-semibold" data-no-translit>
            {detail.fileName || `#${detail.id}`}
          </h2>
          <p className="text-ink-muted text-meta mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
            {detail.filial ? <span data-no-translit>{detail.filial.name}</span> : null}
            {detail.by ? <span data-no-translit>{detail.by.fullName}</span> : null}
            {detail.at ? <span className="tabular">{formatDateTime(detail.at)}</span> : null}
            {detail.deliveryDate ? <span>{`Yetkazish: ${dayTitle(detail.deliveryDate)}`}</span> : null}
            {/* O'qish paytida server `0` beradi — «hali ma'lum emas», ko'rsatilmaydi (E2E 5). */}
            {detail.rowsTotal !== null && (detail.status !== "parsing" || detail.rowsTotal > 0) ? (
              <span className="tabular">{`Fayl qatorlari: ${count(detail.rowsTotal)}`}</span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {detail.status ? (
            <StatusPill label={STATUS_LABEL[detail.status]} color={STATUS_COLOR[detail.status]} />
          ) : (
            <StatusPill label={detail.statusRaw || "—"} color="var(--ink-faint)" />
          )}
          <Button variant="outline" size="sm" disabled={file.isPending} onClick={() => file.mutate()}>
            {file.isPending ? <LoaderCircle className="animate-spin" /> : <Download />}
            Asl fayl
          </Button>
        </div>
      </div>

      {readText ? (
        <p className="text-ink-muted text-meta flex flex-wrap items-center gap-2">
          {detail.parser === "ai" ? <Sparkles className="size-3.5" aria-hidden /> : null}
          <span>{readText}</span>
          {/* 197 §2: o'qish vaqti — faqat server bergan bo'lsa. */}
          {detail.parseSeconds !== null ? (
            <span className="tabular">{`· ${secondsText(detail.parseSeconds)} soniyada o'qildi`}</span>
          ) : null}
          {detail.aiFallback ? (
            <span className="text-warn font-medium">AI ishlamadi — shablon ishlatildi</span>
          ) : null}
        </p>
      ) : null}
      {detail.note ? (
        <p className="text-ink-muted text-meta">
          {"Izoh: "}
          <span data-no-translit>{detail.note}</span>
        </p>
      ) : null}
      {before ? (
        <p role="status" className="bg-warn-soft text-warn text-meta flex items-start gap-2 rounded-lg px-3 py-2 font-medium">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span>Bu fayl shu filialga avval ham yuklangan</span>
            <span className="tabular">
              {[`#${before.id}`, before.at ? formatDateTime(before.at) : null, before.created !== null ? `${before.created} ta zakaz yaratilgan` : null]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <span>Takror qatorlar «Takror» belgisi bilan chiqariladi — qayta yaratishdan oldin tekshiring.</span>
          </span>
        </p>
      ) : null}
    </section>
  );
}

function DetailBody({ detail, onReupload }: { detail: ImportDetail; onReupload: (filialId: number | null) => void }) {
  switch (detail.status) {
    case "parsing":
    case "committing":
      return <BusyPanel detail={detail} />;
    case "failed":
      return <FailedPanel detail={detail} onReupload={onReupload} />;
    case "ready":
      return <ImportReview detail={detail} />;
    case "committed":
      return <CommitResultView detail={detail} />;
    case "cancelled":
      return (
        <EmptyView
          Icon={Ban}
          title="Yuklash yopilgan"
          description="Bu fayldan zakaz yaratilmagan. Tasdiqlanmagan yuklash 24 soatdan keyin o'zi yopiladi."
          action={
            <Button variant="outline" onClick={() => onReupload(detail.filial?.id ?? null)}>
              <FileUp />
              Qayta yuklash
            </Button>
          }
          className={BOX}
        />
      );
    default:
      return (
        <EmptyView
          Icon={FileSpreadsheet}
          title="Noma'lum holat"
          description={`Server holati: ${detail.statusRaw || "—"}. Sahifani yangilab ko'ring.`}
          className={BOX}
        />
      );
  }
}

/** O'qish yoki fon commiti — 2 soniyada bir holat so'raladi (`use-import.ts`). */
function BusyPanel({ detail }: { detail: ImportDetail }) {
  const parsing = detail.status === "parsing";
  const done = detail.progress?.done ?? null;
  const total = detail.progress?.total ?? null;
  const share = done !== null && total !== null && total > 0 ? Math.min(1, Math.max(0, done / total)) : null;

  return (
    <section className={`${BOX} flex flex-col gap-3 px-4 py-5 sm:px-5`} aria-live="polite">
      <p className="text-ink text-body flex items-center gap-2 font-semibold">
        <LoaderCircle className="text-brand size-4 animate-spin" aria-hidden />
        {parsing ? "Server faylni o'qiyapti" : "Zakazlar yaratilmoqda"}
      </p>
      <div
        role="progressbar"
        aria-label={parsing ? "O'qish jarayoni" : "Yaratish jarayoni"}
        aria-valuemin={0}
        aria-valuemax={total ?? undefined}
        aria-valuenow={done ?? undefined}
        className="bg-subtle h-2 overflow-hidden rounded-full"
      >
        {share !== null ? (
          <div className="bg-brand h-full rounded-full transition-[width] duration-(--dur-micro)" style={{ width: `${share * 100}%` }} />
        ) : (
          <div className="bg-brand/40 h-full w-1/3 animate-pulse rounded-full" />
        )}
      </div>
      {/* Jami hali `0` — «0 / 0» chiqmasin (E2E 5). */}
      {done !== null && total !== null && total > 0 ? (
        <p className="text-ink-muted text-meta tabular">{`${parsing ? "Bo'laklar" : "Qatorlar"}: ${done} / ${total}`}</p>
      ) : null}
      <p className="text-ink-faint text-meta">
        {parsing
          ? "Odatda bir necha soniya. Sahifani yopsangiz ham o'qish davom etadi — tarixdan qaytib ochasiz."
          : "Ko'p qatorli yuklash fonda yaratiladi. Sahifani yopsangiz ham davom etadi — natija shu yerda chiqadi."}
      </p>
    </section>
  );
}

/** `failed` — sabab kodi bo'yicha matn va keyingi qadam (shablon yoki qayta yuklash). */
function FailedPanel({ detail, onReupload }: { detail: ImportDetail; onReupload: (filialId: number | null) => void }) {
  const refresh = useRefreshImport(detail.id);
  const help = failureHelp(detail.code, detail.detail);
  const [confirmClose, setConfirmClose] = useState(false);
  const template = useMutation({
    mutationFn: () => downloadTemplate(detail.filial?.id ?? null),
    onSuccess: (name) => toast.success("Shablon yuklab olindi", { description: name }),
    onError: (error) => toast.error(importErrorText(error, "Shablonni yuklab bo'lmadi")),
  });
  const close = useMutation({
    mutationFn: () => cancelImport(detail.id),
    onSuccess: () => {
      setConfirmClose(false);
      toast.success("Yuklash yopildi");
      refresh();
    },
    onError: (error) => {
      setConfirmClose(false);
      toast.error(importErrorText(error, "Yuklashni yopishda xatolik"));
      refresh();
    },
  });

  return (
    <section className={`${BOX} flex flex-col gap-3 px-4 py-5 sm:px-5`}>
      <div className="flex items-start gap-3">
        <span className="bg-danger-soft rounded-xl p-2.5" aria-hidden>
          <TriangleAlert className="text-danger size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-ink text-body font-semibold">{help.title}</p>
          <p className="text-ink-muted text-dense mt-1">{help.text}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onReupload(detail.filial?.id ?? null)}>
          <RefreshCw />
          Qayta yuklash
        </Button>
        {help.suggestTemplate ? (
          <Button variant="outline" disabled={template.isPending} onClick={() => template.mutate()}>
            {template.isPending ? <LoaderCircle className="animate-spin" /> : <Download />}
            Shablonni yuklab olish
          </Button>
        ) : null}
        <Button variant="ghost" onClick={() => setConfirmClose(true)}>
          <Ban />
          Yuklashni yopish
        </Button>
      </div>
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={(next) => (close.isPending ? null : setConfirmClose(next))}
        title="Yuklashni yopasizmi?"
        description="Bu fayldan zakaz yaratilmaydi, yuklash tarixda «Yopilgan» bo'lib qoladi."
        confirmLabel="Yopish"
        isPending={close.isPending}
        onConfirm={() => close.mutate()}
      />
    </section>
  );
}
