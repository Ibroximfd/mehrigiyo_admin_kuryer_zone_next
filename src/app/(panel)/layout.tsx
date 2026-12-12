"use client";

import { Suspense } from "react";

import { FilterMemory } from "@/components/panel/filter-memory";
import { MainScrollMemory } from "@/components/panel/main-scroll-memory";
import { PanelShell } from "@/components/panel/panel-shell";
import { RequireAuth } from "@/components/require-auth";
import { ChiefOrderLive } from "@/features/chief/components/chief-order-live";
import { ChiefSiteGate } from "@/features/chief/components/chief-site-gate";
import { CourierTransferLive } from "@/features/courier-transfer/components/courier-transfer-live";
import { ChatLive } from "@/features/staff-chat/components/chat-live";

/**
 * Panel ichidagi barcha sahifalar uchun umumiy karkas.
 *
 * `(panel)` qavs ichidagi papka — Next'ning "route group" imkoniyati: u
 * manzilga qo'shilmaydi, faqat shu papkadagi sahifalarga umumiy layout
 * beradi. Ya'ni `/`, `/orders`, `/couriers` — hammasi shu sidebar
 * ichida ochiladi, xuddi Flutter'dagi `StatefulShellRoute` kabi.
 */
export default function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequireAuth>
      <PanelShell>
        {/* Sahifalar `nuqs` (ichida `useSearchParams`) ishlatadi — statik
            eksportda Suspense chegarasi talab qilinadi. */}
        <Suspense fallback={null}>
          <MainScrollMemory />
          {/* Har sahifa filtri xodim bo'yicha saqlanadi — chiqib kirsa ham qaytadi (52-hujjat). */}
          <FilterMemory />
          <ChiefSiteGate>{children}</ChiefSiteGate>
          {/* Logistlar chati soketi va menyudagi son (hujjat 179/185) — butun panelda. */}
          <ChatLive />
          {/* Kuryer almashish hodisalari (hujjat 203 §7.3) — menyudagi son, ro'yxat va zakaz belgisi. */}
          <CourierTransferLive />
          {/* Logist kuryer bergan zakaz (javob 235-F §7) — ro'yxatlar yangilanadi, qisqa xabar. */}
          <ChiefOrderLive />
        </Suspense>
      </PanelShell>
    </RequireAuth>
  );
}
