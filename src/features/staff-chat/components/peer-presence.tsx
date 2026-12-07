import { cn } from "@/lib/utils";

import { presenceLabel } from "../chief-chat";
import type { PeerPresence } from "../chief-chat";

/**
 * Suhbatdosh holati matni (205 A4): «Onlayn» yoki «Faol edi: 5 daqiqa oldin».
 * Rang yolg'iz belgi emas — matn doim bor. Holat noma'lum (`null`) — hech
 * narsa chizilmaydi. Logist saytidagi `PresenceText` bilan bir xil.
 */
export function PresenceText({ presence, className }: { presence: PeerPresence | null; className?: string }) {
  const label = presenceLabel(presence);
  if (!label) return null;
  return <span className={cn(label.online ? "text-ok" : "text-ink-faint", className)}>{label.text}</span>;
}

/**
 * Avatar burchagidagi onlayn nuqtasi (logistdagi `PeerAvatar` nuqtasi bilan
 * bir xil). Faqat onlayn bo'lganda chiziladi; yonida doim matn bor.
 */
export function WithOnlineDot({ online, children }: { online: boolean; children: React.ReactNode }) {
  return (
    <span className="relative inline-flex shrink-0">
      {children}
      {online ? (
        <span aria-hidden className="bg-ok ring-surface absolute right-0 bottom-0 size-2.5 rounded-full ring-2" />
      ) : null}
    </span>
  );
}
