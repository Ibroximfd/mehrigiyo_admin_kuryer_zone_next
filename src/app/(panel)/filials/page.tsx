"use client";

import { PageHeader } from "@/components/kit/page-header";
import { ChiefGate } from "@/features/chief/components/chief-gate";
import { FilialReportView } from "@/features/filial-report/components/filial-report-view";

/** Filiallar hisoboti (hujjat 178 A, javob 187): filial kesimida zakazlar, manzil va pul — davr bo'yicha. */
export default function FilialsPage() {
  return (
    <>
      <PageHeader title="Filiallar hisoboti" description="Har filial: zakazlar holati, manzillar, pul va topshirilgani" />
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <ChiefGate>{() => <FilialReportView />}</ChiefGate>
      </div>
    </>
  );
}
