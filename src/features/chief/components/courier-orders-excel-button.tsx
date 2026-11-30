"use client";

import { useMutation } from "@tanstack/react-query";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { downloadCourierOrdersExcel } from "@/features/chief/api";

import { courierExportNotice } from "../courier-orders-export";

/**
 * Tanlangan kuryerning yo'ldagi zakazlari Excel'da (hujjat 149): telefon, manzil, mahsulotlar, sovg'alar,
 * summa — tumanlar bo'yicha. Ekrandagi holat chipi va sanaga qaramaydi: doim kuryer qo'lidagilar.
 */
export function CourierOrdersExcelButton({ courierId, className }: { courierId: number; className?: string }) {
  const download = useMutation({
    mutationFn: () => downloadCourierOrdersExcel(courierId),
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
      disabled={download.isPending}
      aria-busy={download.isPending}
      title="Kuryer qo'lidagi, hali yetkazilmagan zakazlar — tumanlar bo'yicha"
      onClick={() => download.mutate()}
      className={className}
    >
      {download.isPending ? <LoaderCircle className="animate-spin" /> : <FileSpreadsheet />}
      <span className="truncate">{"Excel — yo'ldagi zakazlar"}</span>
    </Button>
  );
}
