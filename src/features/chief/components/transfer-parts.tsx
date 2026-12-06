import type { TransferCloseText } from "@/features/orders/courier-transfer";
import { cn } from "@/lib/utils";

/**
 * Kuryerdan kuryerga uzatish (203) bo'laklari — zakaz detali, tarix va
 * «Kuryer almashish» ro'yxati uchun bir xil. Kuryer ismi tarjimasiz bo'lakda,
 * jumla alohida: tarjimon faqat jumlani o'giradi.
 */

/** «A → B»; o'chirilgan kuryer — «—». */
export function TransferPair({ from, to, className }: { from: string | null; to: string | null; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 flex-wrap items-center gap-x-1.5", className)}>
      <span data-no-translit>{from || "—"}</span>
      <span aria-hidden className="text-ink-faint">
        →
      </span>
      <span data-no-translit>{to || "—"}</span>
    </span>
  );
}

/** Yopilish sababi (§3): «Bobur Aliyev smenadan chiqdi», «Kuryer zakazni o'zi yetkazdi». */
export function TransferCloseReason({ close }: { close: TransferCloseText }) {
  return (
    <>
      {close.who ? (
        <>
          <span data-no-translit>{close.who}</span>{" "}
        </>
      ) : null}
      <span>{close.text}</span>
    </>
  );
}
