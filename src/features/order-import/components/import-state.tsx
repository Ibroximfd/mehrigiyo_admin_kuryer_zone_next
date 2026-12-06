"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { FileQuestion, ServerCog } from "lucide-react";

import { QueryStateView } from "@/components/kit/query-state";
import { EmptyView } from "@/components/kit/state-views";
import { errorCode } from "@/lib/api-client";

const BOX = "border-line bg-surface rounded-2xl border";

/**
 * Fayldan yuklash so'rovi holatlari. `api.ts` kodsiz 404 ni `endpoint_missing`
 * kodiga aylantiradi — umumiy galereya uni «xato» deb chizmasin, neytral
 * «server hali chiqarmagan» bo'lsin. `import_not_found` — qizil xato emas,
 * «topilmadi» (boshqa bosh kuryerniki yoki eski havola). Qolgani umumiy.
 */
export function ImportQueryState<T>({
  query,
  skeleton,
  notFoundAction,
  missingTitle = "Fayldan yuklash serverda hali yo'q",
  deniedTitle = "Fayldan yuklash sizga ochilmagan",
  children,
}: {
  query: UseQueryResult<T>;
  skeleton: React.ReactNode;
  notFoundAction?: React.ReactNode;
  /** Bo'lim nomi bilan (masalan «Mosliklar…»); sukut — butun «Fayldan yuklash». */
  missingTitle?: string;
  deniedTitle?: string;
  children: (data: T) => React.ReactNode;
}) {
  const code = query.isError && query.data === undefined ? errorCode(query.error) : null;
  if (code === "endpoint_missing") {
    return (
      <EmptyView
        Icon={ServerCog}
        title={missingTitle}
        description="Backend yangilanishi chiqishi bilan shu yerda ishlaydi. Qolgan bo'limlar odatdagidek."
        className={BOX}
      />
    );
  }
  if (code === "import_not_found") {
    return (
      <EmptyView
        Icon={FileQuestion}
        title="Yuklash topilmadi"
        description="U boshqa bosh kuryerniki yoki havola eskirgan."
        action={notFoundAction}
        className={BOX}
      />
    );
  }
  return (
    <QueryStateView
      query={query}
      deniedTitle={deniedTitle}
      missingTitle={missingTitle}
      skeleton={skeleton}
    >
      {children}
    </QueryStateView>
  );
}
