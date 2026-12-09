"use client";

import { PageHeader } from "@/components/kit/page-header";
import { ChiefGate } from "@/features/chief/components/chief-gate";
import { TransferListView } from "@/features/courier-transfer/components/transfer-list-view";

/** Kuryer almashish (hujjat 203 §7.4): kuryerlar bir-biriga zakaz berish so'rovlari — faqat ko'rish. */
export default function TransfersPage() {
  return (
    <>
      <PageHeader title="Kuryer almashish" description="Kuryerlaringiz zakazni boshqa kuryerga berishni so'ragan — logist hal qiladi, siz kuzatasiz" />
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <ChiefGate>{() => <TransferListView />}</ChiefGate>
      </div>
    </>
  );
}
