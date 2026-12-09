"use client";

import { PageHeader } from "@/components/kit/page-header";
import { ChiefGate } from "@/features/chief/components/chief-gate";
import { TransferListView } from "@/features/courier-transfer/components/transfer-list-view";

/**
 * Kuryer almashish (hujjat 203 §7.4, 226 §A4): kuryerlar zakazni bir-biriga
 * o'zi beradi — bosh kuryer faqat kuzatadi.
 */
export default function TransfersPage() {
  return (
    <>
      <PageHeader title="Kuryer almashish" description="Kuryerlaringiz zakazni bir-biriga o'zi beradi — siz kuzatasiz" />
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <ChiefGate>{() => <TransferListView />}</ChiefGate>
      </div>
    </>
  );
}
