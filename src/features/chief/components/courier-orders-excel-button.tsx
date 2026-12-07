"use client";

import { useMutation } from "@tanstack/react-query";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { downloadCourierOrdersExcel } from "@/features/chief/api";
import type { ChiefOrdersQuery } from "@/features/chief/api";

import { courierExportNotice } from "../courier-orders-export";

/**
 * Ekrandagi zakazlar Excel'da (hujjat 149 → 213): holat chipi, kuryer, sana, qidiruv va boshqa filtrlar
 * bilan — ro'yxat qaysi zakazlarni ko'rsatsa, fayl ham aynan shularni (hamma sahifa). Telefon, manzil,
 * mahsulotlar, sovg'alar, summa — tumanlar bo'yicha. `disabled` — ro'yxat bo'sh (so'rov behuda).
 */
export function CourierOrdersExcelButton({
  query,
  disabled = false,
  className,
}: {
  query: ChiefOrdersQuery;
  disabled?: boolean;
  className?: string;
}) {
  const download = useMutation({
    mutationFn: () => downloadCourierOrdersExcel(query),
    onSuccess: (name) => toast.success(`Yuklab olindi: ${name}`),
    onError: (error) => {
      const notice = courierExportNotice(error);
      if (notice.tone === "info") toast.info(notice.message);
      else toast.error(notice.message);
    },
  });
  return (
    <Button
      variant="outline"
      disabled={disabled || download.isPending}
      aria-busy={download.isPending}
      title="Ekrandagi ro'yxat — shu filtrlar bilan, hamma sahifa, tumanlar bo'yicha"
      onClick={() => download.mutate()}
      className={className}
    >
      {download.isPending ? <LoaderCircle className="animate-spin" /> : <FileSpreadsheet />}
      <span className="truncate">Excel</span>
    </Button>
  );
}
