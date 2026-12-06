"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { CalendarX2 } from "lucide-react";

import { QueryStateView } from "@/components/kit/query-state";
import { EmptyView } from "@/components/kit/state-views";

import { reportErrorText } from "../handover";

const BOX = "border-line bg-surface rounded-2xl border";

/**
 * Hisobot so'rovi holatlari: tanilgan kodlar (`date_in_future`,
 * `range_too_long`, `filial_not_found`, 187 §3–4) — tushunarli matn bilan,
 * qolgani umumiy galereya (ruxsat · server chiqarmagan · xato · oflayn · skelet).
 */
export function ReportState<T>({
  query,
  skeleton,
  children,
}: {
  query: UseQueryResult<T>;
  skeleton: React.ReactNode;
  children: (data: T) => React.ReactNode;
}) {
  const known = query.isError && query.data === undefined ? reportErrorText(query.error) : null;
  if (known) {
    return <EmptyView Icon={CalendarX2} title="Hisobotni ochib bo'lmadi" description={known} className={BOX} />;
  }
  return (
    <QueryStateView
      query={query}
      deniedTitle="Filiallar hisoboti sizga ochilmagan"
      missingTitle="Filiallar hisoboti serverda hali yo'q"
      skeleton={skeleton}
    >
      {children}
    </QueryStateView>
  );
}
