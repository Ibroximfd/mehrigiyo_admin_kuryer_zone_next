"use client";

import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { fetchCourierOrdersPdf } from "@/features/chief/api";
import type { ChiefOrdersQuery } from "@/features/chief/api";
import { errorMessage } from "@/lib/api-client";
import { saveBlob } from "@/lib/save-file";
import { shareFile } from "@/lib/share-file";
import type { ShareOutcome } from "@/lib/share-file";

import { courierExportNotice } from "../courier-orders-export";

/**
 * Ulashishdan keyin. Brauzer bosishni «eskirgan» desa (PDF serverdan uzoq keldi) — toastdagi tugma yangi
 * bosish beradi; u ham o'tmasa yoki brauzerda ulashish yo'q bo'lsa — PDF yuklanadi, qo'lda biriktiriladi.
 */
function afterShare(file: File, outcome: ShareOutcome, retried = false): void {
  if (outcome === "needs-gesture" && !retried) {
    toast.info("PDF tayyor — yuborish uchun yana bosing", {
      duration: 20_000,
      action: {
        label: "Yuborish",
        onClick: () => {
          shareFile(file)
            .then((next) => afterShare(file, next, true))
            .catch((error: unknown) => toast.error(errorMessage(error, "PDF ni ulashib bo'lmadi")));
        },
      },
    });
    return;
  }
  if (outcome === "needs-gesture" || outcome === "unsupported") {
    saveBlob(file, file.name);
    toast.info("Bu brauzerda ulashish yo'q — PDF yuklab olindi, Telegram'da biriktiring");
  }
}

/**
 * Ekrandagi zakazlar (Excel'dagi filtr bilan, hujjat 213) PDF da — qurilmaning «Ulashish» oynasi orqali
 * Telegram'ga (egasi, 2026-12-07). Excel yuklab olish uchun qoladi: Chrome `.xlsx` ni ulashishga ruxsat
 * bermaydi. `disabled` — ro'yxat bo'sh.
 */
export function CourierOrdersShareButton({
  query,
  disabled = false,
  className,
}: {
  query: ChiefOrdersQuery;
  disabled?: boolean;
  className?: string;
}) {
  const share = useMutation({
    mutationFn: async () => {
      const file = await fetchCourierOrdersPdf(query);
      return { file, outcome: await shareFile(file) };
    },
    onSuccess: ({ file, outcome }) => afterShare(file, outcome),
    onError: (error) => {
      const notice = courierExportNotice(error, "pdf");
      if (notice.tone === "info") toast.info(notice.message);
      else toast.error(notice.message);
    },
  });
  return (
    <Button
      variant="outline"
      disabled={disabled || share.isPending}
      aria-busy={share.isPending}
      title="PDF — telefon yoki kompyuterning «Ulashish» oynasi orqali Telegram'ga"
      onClick={() => share.mutate()}
      className={className}
    >
      {share.isPending ? <LoaderCircle className="animate-spin" /> : <Share2 />}
      <span className="truncate">Telegramga yuborish</span>
    </Button>
  );
}
