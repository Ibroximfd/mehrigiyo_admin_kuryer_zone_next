"use client";

import { FileUp } from "lucide-react";
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from "nuqs";

import { FilterChips } from "@/components/kit/filter-chips";
import { Button } from "@/components/ui/button";
import { useSalesCenters } from "@/features/sales-centers/use-sales-centers";

import type { HistoryFilters } from "../api";

import { ImportDetailView } from "./import-detail";
import { ImportHistoryView } from "./import-history";
import { ProductMapView } from "./product-map-view";
import { UploadDialog } from "./upload-dialog";

/**
 * Ekran holati URLda (havola ulashilsa o'sha ko'rinish): `import` — ochiq
 * yuklash, `upload=1&filial=<id>` — shu filialga yuklash oynasi (filialsiz
 * ochilmaydi), tarix filtri faqat filial `f` va sahifa `page` (egasi,
 * 2026-12-06: holat va sana filtri kerak emas), bo'lim `v` (`map` — Mosliklar,
 * 192 §4.5) va uning filiali `mf`.
 */
const VIEWS = ["history", "map"] as const;
type ImportsTab = (typeof VIEWS)[number];
const VIEW_OPTIONS: { value: ImportsTab; label: string }[] = [
  { value: "history", label: "Yuklashlar" },
  { value: "map", label: "Mosliklar" },
];

const PARAMS = {
  v: parseAsStringLiteral(VIEWS).withDefault("history"),
  mf: parseAsInteger,
  import: parseAsInteger,
  upload: parseAsInteger,
  filial: parseAsInteger,
  f: parseAsInteger,
  page: parseAsInteger.withDefault(1),
};

/** «Fayldan yuklash» (hujjat 178-B, javob 189): tarix ↔ bitta yuklash, ustida yuklash oynasi. */
export function ImportsView() {
  const [state, setState] = useQueryStates(PARAMS);
  const { centers } = useSalesCenters();
  const filters: HistoryFilters = { filialId: state.f, page: Math.max(1, state.page) };
  // Oyna faqat ma'lum filial bilan: ro'yxatda yo'q (eski havola) yoki filialsiz — ochilmaydi.
  const uploadFilial = state.upload === 1 ? (centers?.find((center) => center.id === state.filial) ?? null) : null;

  const historyFilial = state.f;
  // Yuklash faqat filial tanlanganda — o'sha filialga (filialsiz yuklash yo'q).
  const uploadHere = historyFilial === null ? null : () => void setState({ upload: 1, filial: historyFilial });
  const closeUpload = () => void setState({ upload: null, filial: null });

  return (
    <>
      {state.import !== null ? (
        <ImportDetailView
          importId={state.import}
          onBack={() => void setState({ import: null })}
          onReupload={(filialId) => void setState({ import: null, upload: filialId === null ? null : 1, filial: filialId })}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <FilterChips<ImportsTab>
            label="Bo'lim"
            options={VIEW_OPTIONS}
            value={state.v}
            onChange={(next) => void setState({ v: next === "history" ? null : next })}
          />
          {state.v === "map" ? (
            <ProductMapView filialId={state.mf} onFilial={(filialId) => void setState({ mf: filialId })} />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-ink-muted text-dense max-w-2xl">
                  Filialdan kelgan Excel ro&apos;yxat zakazga aylanadi: server o&apos;qiydi, siz har qatorni ko&apos;rib chiqasiz va
                  tasdiqlaysiz. Zakazlar to&apos;g&apos;ridan-to&apos;g&apos;ri sizga «Kelganlar» ga tushadi.
                </p>
                {uploadHere ? (
                  <Button onClick={uploadHere}>
                    <FileUp />
                    Fayl yuklash
                  </Button>
                ) : null}
              </div>
              <ImportHistoryView
                filters={filters}
                onFilters={(next) =>
                  void setState({
                    ...(next.filialId !== undefined ? { f: next.filialId } : {}),
                    ...(next.page !== undefined ? { page: next.page <= 1 ? null : next.page } : {}),
                  })
                }
                onOpen={(importId) => void setState({ import: importId })}
                onUpload={uploadHere}
              />
            </>
          )}
        </div>
      )}
      {uploadFilial ? (
        <UploadDialog
          filial={{ id: uploadFilial.id, name: uploadFilial.name }}
          onClose={closeUpload}
          onCreated={(importId) => void setState({ upload: null, filial: null, import: importId })}
        />
      ) : null}
    </>
  );
}
