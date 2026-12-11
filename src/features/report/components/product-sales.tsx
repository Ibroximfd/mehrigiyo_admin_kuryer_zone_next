import { Meter, meterMax } from "@/components/kit/meter";
import { Panel } from "@/components/kit/panel";
import { ProductThumb } from "@/components/kit/product-thumb";
import { groupThousands } from "@/lib/format";
import { shownQuantity, shownUnit } from "@/lib/item-ref";
import { cn } from "@/lib/utils";

import type { ProductTotal } from "../types";

/** Har mahsulot o'z birligida (donada yuritiladigani — donada); nol ham chiziladi. Mahsulot umuman yo'q — bo'lim yo'q. */
export function ProductSales({ products }: { products: readonly ProductTotal[] }) {
  if (products.length === 0) return null;
  const rows = products.map((row) => ({ ...row, shown: shownQuantity(row.item, row.quantity) }));
  const max = meterMax(rows.map((row) => row.shown));
  return (
    <Panel title="Yetkazilgan mahsulotlar">
      <ul className="grid gap-x-8 gap-y-4 px-4 pb-5 sm:px-5 md:grid-cols-2 2xl:grid-cols-3">
        {rows.map((row, index) => (
          <li key={row.item.id} className="flex min-w-0 items-center gap-3">
            <ProductThumb src={row.item.image} name={row.item.name} size="md" className={cn(row.shown <= 0 && "opacity-60")} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className={cn("truncate text-dense font-medium", row.shown > 0 ? "text-ink" : "text-ink-muted")} data-no-translit>
                  {row.item.name}
                </span>
                <span className={cn("tabular shrink-0 text-dense font-semibold", row.shown > 0 ? "text-ink" : "text-ink-faint")}>
                  {`${groupThousands(row.shown)} ${shownUnit(row.item)}`}
                </span>
              </div>
              <Meter value={row.shown} max={max} order={index} />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
