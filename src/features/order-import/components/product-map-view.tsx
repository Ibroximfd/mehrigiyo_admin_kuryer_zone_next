"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Building2, Link2Off, SearchX, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { Field, inputClass } from "@/components/kit/field";
import { SelectField } from "@/components/kit/select-field";
import { EmptyView, TableSkeleton } from "@/components/kit/state-views";
import { StatusPill } from "@/components/kit/status-pill";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

import { deleteProductMapping, fetchProductMap } from "../api";
import { UNIT_LABEL } from "../display";
import { importErrorText } from "../failure";
import { logisticsHint } from "../filials";
import { matchesMapping } from "../product-map";
import type { ProductMapping } from "../product-map";
import { useImportFilials } from "../use-import-filials";

import { ImportQueryState } from "./import-state";

const BOX = "border-line bg-surface rounded-2xl border";

/**
 * «Mosliklar» (189 B.4, javob 192 §4.5): fayldagi xom nom → katalog mahsuloti,
 * filial bo'yicha. Server qatorda mahsulot qo'lda tanlanganda o'zi saqlaydi —
 * bu yerda ko'rish va noto'g'risini o'chirish. Filial majburiy (`filial_id`);
 * bitta filial bo'lsa o'zi tanlanadi. Tartib — serverniki, qidiruv faqat
 * ko'rinishni qisqartiradi.
 */
export function ProductMapView({ filialId, onFilial }: { filialId: number | null; onFilial: (id: number | null) => void }) {
  const filials = useImportFilials();
  const [search, setSearch] = useState("");
  const [removing, setRemoving] = useState<ProductMapping | null>(null);
  const queryClient = useQueryClient();
  const selected = filialId ?? (filials?.length === 1 ? (filials[0]?.id ?? null) : null);

  const list = useQuery({
    queryKey: queryKeys.chiefImportProductMap(selected ?? 0),
    queryFn: ({ signal }) => fetchProductMap(selected ?? 0, signal),
    enabled: selected !== null,
  });

  const remove = useMutation({
    mutationFn: (mapping: ProductMapping) => deleteProductMapping(mapping.id),
    onSuccess: (result) => {
      if (result === "gone") toast.info("Moslik allaqachon o'chirilgan");
      else toast.success("Moslik o'chirildi");
    },
    onError: (error) => toast.error(importErrorText(error, "Moslikni o'chirishda xatolik")),
    onSettled: () => {
      setRemoving(null);
      if (selected !== null)
        void queryClient.invalidateQueries({
          queryKey: queryKeys.chiefImportProductMap(selected),
        });
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-muted text-dense max-w-2xl">
        Fayldagi mahsulot nomi katalogdagi qaysi mahsulot ekanini server eslab qoladi — ko&apos;rib chiqishda mahsulotni qo&apos;lda
        tanlaganingizda. Noto&apos;g&apos;ri moslikni o&apos;chirsangiz, keyingi faylda bu nom qayta aniqlanadi.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Filial" hint={logisticsHint(filials?.find((filial) => filial.id === selected))}>
          <SelectField
            label="Filial"
            allLabel="Filialni tanlang"
            value={selected === null ? null : String(selected)}
            options={(filials ?? []).map((filial) => ({
              value: String(filial.id),
              label: filial.name,
              translate: false,
            }))}
            onChange={(value) => onFilial(value === null ? null : Number(value))}
          />
        </Field>
        <Field label="Qidirish" htmlFor="product-map-search">
          <input
            id="product-map-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Fayldagi nom yoki mahsulot"
            className={inputClass}
          />
        </Field>
      </div>

      {filials === null ? (
        <TableSkeleton rows={6} className={BOX} />
      ) : filials.length === 0 ? (
        <EmptyView
          Icon={Building2}
          title="Sizga filial bog'lanmagan"
          description="Mosliklar filial bo'yicha saqlanadi. Filialni bosh logist bog'laydi."
          className={BOX}
        />
      ) : selected === null ? (
        <EmptyView Icon={Building2} title="Filialni tanlang" description="Mosliklar har filialda alohida." className={BOX} />
      ) : (
        <ImportQueryState
          query={list}
          skeleton={<TableSkeleton rows={6} className={BOX} />}
          missingTitle="Mosliklar serverda hali yo'q"
          deniedTitle="Mosliklar sizga ochilmagan"
        >
          {(mappings) => {
            const shown = mappings.filter((mapping) => matchesMapping(mapping, search));
            if (mappings.length === 0) {
              return (
                <EmptyView
                  Icon={Link2Off}
                  title="Bu filialda saqlangan moslik yo'q"
                  description="Ko'rib chiqishda mahsulotni qo'lda tanlasangiz, moslik shu yerda paydo bo'ladi."
                  className={BOX}
                />
              );
            }
            if (shown.length === 0) {
              return (
                <EmptyView
                  Icon={SearchX}
                  title="Qidiruv bo'yicha moslik topilmadi"
                  action={
                    <Button variant="outline" onClick={() => setSearch("")}>
                      Qidiruvni tozalash
                    </Button>
                  }
                  className={BOX}
                />
              );
            }
            return (
              <ul className={`${BOX} divide-line divide-y overflow-hidden`}>
                {shown.map((mapping) => (
                  <li key={mapping.id}>
                    <MappingRow mapping={mapping} busy={remove.isPending} onRemove={() => setRemoving(mapping)} />
                  </li>
                ))}
              </ul>
            );
          }}
        </ImportQueryState>
      )}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(next) => (next || remove.isPending ? null : setRemoving(null))}
        title="Moslik o'chirilsinmi?"
        description={removing ? `«${removing.rawName}» → «${removing.product?.name ?? "—"}»` : undefined}
        consequence="Keyingi fayllarda bu nom qayta aniqlanadi yoki qo'lda tanlanadi. Yaratilgan zakazlar o'zgarmaydi."
        confirmLabel="O'chirish"
        isPending={remove.isPending}
        onConfirm={() => {
          if (removing && !remove.isPending) remove.mutate(removing);
        }}
      />
    </div>
  );
}

function MappingRow({ mapping, busy, onRemove }: { mapping: ProductMapping; busy: boolean; onRemove: () => void }) {
  const at = mapping.updatedAt ?? mapping.createdAt;
  return (
    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-dense flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-ink-muted min-w-0 break-words" data-no-translit>
            {mapping.rawName || "—"}
          </span>
          <ArrowRight className="text-ink-faint size-4 shrink-0" aria-hidden />
          <span className="text-ink min-w-0 font-medium break-words" data-no-translit>
            {mapping.product?.name ?? "—"}
          </span>
          {mapping.piece ? <StatusPill label={UNIT_LABEL.piece} color="var(--info)" size="sm" /> : null}
        </p>
        <p className="text-ink-faint text-meta mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
          {mapping.by?.fullName ? (
            <span>
              {"Saqladi: "}
              <span data-no-translit>{mapping.by.fullName}</span>
            </span>
          ) : null}
          {at ? <span className="tabular">{formatDateTime(at)}</span> : null}
        </p>
      </div>
      <Button variant="ghost" size="sm" disabled={busy} onClick={onRemove} className="self-start sm:self-auto">
        <Trash2 />
        O&apos;chirish
      </Button>
    </div>
  );
}
