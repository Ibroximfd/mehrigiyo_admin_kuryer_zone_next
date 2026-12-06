"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ADAPTIVE_DIALOG } from "@/components/kit/adaptive-dialog";
import { Field, inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchProductOptions } from "@/features/chief/api";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { districtName } from "@/features/zones/types";
import { useRegionsDictionary } from "@/features/zones/use-zones";
import { formatMoneyInput, parseMoneyInput, todayIso } from "@/lib/format";
import { dayTitle } from "@/lib/iso-day";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";
import { useLocaleStore } from "@/stores/locale-store";

import { patchImportRow } from "../api";
import { PAYMENT_LABEL } from "../codes";
import { UNIT_LABEL, money, rowsLabel } from "../display";
import { QTY_MAX, ROW_FIELDS, ROW_NOTE_MAX, draftErrors, draftOf, rowPatch } from "../edit";
import type { DraftItem, RowDraft, RowField } from "../edit";
import { importFailure } from "../failure";
import { asPaymentMethod } from "../types";
import type { ImportDetail, ImportRow, PaymentMethod, RowsUpdate } from "../types";
import { deliveryDateBounds } from "../upload-rules";
import { useRefreshImport } from "../use-import";

/** `Select` bo'sh qiymatni qabul qilmaydi. */
const NONE = "__none";
const PAYMENTS: PaymentMethod[] = ["cash", "card", "online"];

const EMPTY_ITEM: DraftItem = { productId: null, productName: "", rawName: "", quantity: 1, unit: "box", isGift: false };

/**
 * Qatorni tuzatish (javob 189 §1.5). Faqat o'zgargan maydon yuboriladi;
 * mahsulot — katalogdan (tanlangani shu filial uchun eslab qolinadi), ro'yxat
 * butunligicha almashadi. Telefon, tuman va viloyatning yakuniy hukmi serverda:
 * xato bo'lsa maydon ostida chiqadi va qator saqlanmaydi.
 */
export function RowEditDialog({
  importDetail,
  row,
  onClose,
  onSaved,
}: {
  importDetail: ImportDetail;
  row: ImportRow;
  onClose: () => void;
  onSaved: (update: RowsUpdate) => void;
}) {
  const refresh = useRefreshImport(importDetail.id);
  const locale = useLocaleStore((state) => state.locale);
  const regions = useRegionsDictionary();
  const products = useQuery({
    queryKey: queryKeys.productOptions,
    queryFn: ({ signal }) => fetchProductOptions(signal),
    staleTime: 10 * 60 * 1000,
  });

  const bounds = deliveryDateBounds(todayIso());
  const [draft, setDraft] = useState<RowDraft>(() => draftOf(row));
  const [amountText, setAmountText] = useState(row.payableAmount === null ? "" : formatMoneyInput(row.payableAmount));
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<RowField>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);

  const formErrors = draftErrors(draft, { minDate: bounds.min, maxDate: bounds.max });
  const valid = Object.keys(formErrors).length === 0;
  const errorOf = (field: RowField) => (touched ? formErrors[field] : undefined) ?? serverErrors[field];
  const update = (patch: Partial<RowDraft>, field: RowField) => {
    setDraft((current) => ({ ...current, ...patch }));
    setServerErrors((errors) => ({ ...errors, [field]: undefined }));
    setServerMessage(null);
  };
  const updateItem = (index: number, patch: Partial<DraftItem>) =>
    update({ items: draft.items.map((item, at) => (at === index ? { ...item, ...patch } : item)) }, "items");

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => patchImportRow(importDetail.id, row.row, body),
    onSuccess: (result) => {
      onSaved(result);
      toast.success("Qator saqlandi");
      onClose();
    },
    onError: (error) => {
      const failure = importFailure(error, ROW_FIELDS, "Qatorni saqlashda xatolik");
      setServerErrors(failure.fields);
      setServerMessage(failure.message);
      if (failure.stale) refresh();
    },
  });

  const regionList = regions.data ?? [];
  const region = regionList.find((item) => item.region === draft.region) ?? null;
  const districts = (region?.districts ?? []).filter((district) => district.isActive || district.code === draft.district);
  const productList = products.data ?? [];

  return (
    <Dialog open onOpenChange={(next) => (next || save.isPending ? null : onClose())}>
      <DialogContent className={cn(ADAPTIVE_DIALOG, "sm:max-w-2xl")}>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            setServerMessage(null);
            if (!valid || save.isPending) return;
            const body = rowPatch(row, draft);
            if (Object.keys(body).length === 0) {
              toast.info("O'zgarish yo'q");
              onClose();
              return;
            }
            save.mutate(body);
          }}
        >
          <div className="border-line border-b px-5 pt-5 pb-4">
            <DialogTitle className="text-ink text-title">{`Qatorni tuzatish · ${rowsLabel(row)}`}</DialogTitle>
            <DialogDescription className="text-ink-muted mt-1 text-meta">
              Faqat o&apos;zgartirganingiz saqlanadi. Katalogdan tanlagan mahsulotingiz shu filial uchun eslab qolinadi.
            </DialogDescription>
          </div>

          <fieldset disabled={save.isPending} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mijoz" htmlFor="row-client" error={errorOf("client_name")}>
                <input
                  id="row-client"
                  value={draft.clientName}
                  maxLength={200}
                  onChange={(event) => update({ clientName: event.target.value }, "client_name")}
                  className={inputClass}
                  data-no-translit
                />
              </Field>
              <Field
                label="Telefon"
                htmlFor="row-phone"
                error={errorOf("phone")}
                hint={row.phoneRaw && !row.phone ? `Faylda: ${row.phoneRaw}` : undefined}
              >
                <input
                  id="row-phone"
                  inputMode="tel"
                  value={draft.phone}
                  aria-invalid={Boolean(errorOf("phone"))}
                  onChange={(event) => update({ phone: event.target.value }, "phone")}
                  className={inputClass}
                />
              </Field>
              <Field label="Qo'shimcha telefon" htmlFor="row-contact" error={errorOf("contact_phone")} hint="Ixtiyoriy">
                <input
                  id="row-contact"
                  inputMode="tel"
                  value={draft.contactPhone}
                  aria-invalid={Boolean(errorOf("contact_phone"))}
                  onChange={(event) => update({ contactPhone: event.target.value }, "contact_phone")}
                  className={inputClass}
                />
              </Field>
              <Field
                label="Yetkazish sanasi"
                htmlFor="row-date"
                error={errorOf("delivery_date")}
                hint={importDetail.deliveryDate ? `Bo'sh — yuklash sanasi (${dayTitle(importDetail.deliveryDate)})` : undefined}
              >
                <input
                  id="row-date"
                  type="date"
                  min={bounds.min}
                  max={bounds.max}
                  value={draft.deliveryDate ?? ""}
                  aria-invalid={Boolean(errorOf("delivery_date"))}
                  onChange={(event) => update({ deliveryDate: event.target.value || null }, "delivery_date")}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Viloyat" error={errorOf("region")}>
                <Select
                  value={draft.region ?? undefined}
                  onValueChange={(value) => {
                    const sameRegion = regionList.find((item) => item.region === value)?.districts.some((d) => d.code === draft.district);
                    // Viloyat o'zgarsa, unga tegishli bo'lmagan tuman tozalanadi (server ham shunday qiladi).
                    update({ region: value, district: sameRegion ? draft.district : null }, "region");
                  }}
                >
                  <SelectTrigger aria-label="Viloyat" className="w-full">
                    <SelectValue placeholder={regions.isPending ? "Yuklanmoqda…" : "Viloyatni tanlang"} />
                  </SelectTrigger>
                  <SelectContent>
                    {regionList.map((item) => (
                      <SelectItem key={item.region} value={item.region}>
                        <span data-no-translit>{item.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Tuman" error={errorOf("district")}>
                <Select
                  value={draft.district ?? undefined}
                  disabled={!region}
                  onValueChange={(value) => update({ district: value }, "district")}
                >
                  <SelectTrigger aria-label="Tuman" className="w-full">
                    <SelectValue placeholder={region ? "Tumanni tanlang" : "Avval viloyat"} />
                  </SelectTrigger>
                  <SelectContent>
                    {districts.map((district) => (
                      <SelectItem key={district.code} value={district.code}>
                        <span data-no-translit>{districtName(district, locale)}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Manzil" htmlFor="row-address" error={errorOf("address_text")}>
              <input
                id="row-address"
                value={draft.addressText}
                maxLength={500}
                onChange={(event) => update({ addressText: event.target.value }, "address_text")}
                className={inputClass}
                data-no-translit
              />
            </Field>

            <Field label="Mahsulotlar" error={errorOf("items")}>
              <ul className="flex flex-col gap-2">
                {draft.items.map((item, index) => (
                  <li key={index} className="border-line flex flex-col gap-2 rounded-lg border px-3 py-2.5">
                    {item.rawName ? (
                      <p className="text-ink-faint text-meta">
                        {"Faylda: "}
                        <span data-no-translit>{item.rawName}</span>
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={item.productId === null ? undefined : String(item.productId)}
                        onValueChange={(value) => {
                          const product = productList.find((option) => option.id === Number(value));
                          updateItem(index, { productId: Number(value), productName: product?.title ?? "" });
                        }}
                      >
                        <SelectTrigger aria-label="Mahsulot" className="min-w-0 flex-1 basis-56">
                          <SelectValue placeholder={products.isPending ? "Yuklanmoqda…" : "Katalogdan tanlang"} />
                        </SelectTrigger>
                        <SelectContent>
                          {productList.map((option) => (
                            <SelectItem key={option.id} value={String(option.id)}>
                              <span data-no-translit>{option.title}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={QTY_MAX}
                        aria-label="Soni"
                        value={Number.isFinite(item.quantity) ? item.quantity : ""}
                        onChange={(event) => updateItem(index, { quantity: Number.parseInt(event.target.value, 10) })}
                        className={cn(inputClass, "w-20")}
                      />
                      <Select value={item.unit} onValueChange={(value) => updateItem(index, { unit: value === "piece" ? "piece" : "box" })}>
                        <SelectTrigger aria-label="Birlik" className="w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="box">{UNIT_LABEL.box}</SelectItem>
                          <SelectItem value="piece">{UNIT_LABEL.piece}</SelectItem>
                        </SelectContent>
                      </Select>
                      <label className="text-ink text-dense flex cursor-pointer items-center gap-2 px-1">
                        <Checkbox checked={item.isGift} onCheckedChange={(next) => updateItem(index, { isGift: next === true })} />
                        Sovg&apos;a
                      </label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Mahsulotni olib tashlash"
                        onClick={() => update({ items: draft.items.filter((_, at) => at !== index) }, "items")}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => update({ items: [...draft.items, EMPTY_ITEM] }, "items")}
              >
                <Plus />
                Mahsulot qo&apos;shish
              </Button>
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Yakuniy summa"
                htmlFor="row-amount"
                error={errorOf("payable_amount")}
                hint={`Bo'sh — fayldagi summa (${money(row.fileAmount)}). Katalog bo'yicha: ${money(row.catalogAmount)}`}
              >
                <input
                  id="row-amount"
                  inputMode="numeric"
                  value={amountText}
                  aria-invalid={Boolean(errorOf("payable_amount"))}
                  onChange={(event) => {
                    const text = formatMoneyInput(event.target.value);
                    setAmountText(text);
                    const value = parseMoneyInput(text);
                    update({ payableAmount: Number.isNaN(value) ? null : value }, "payable_amount");
                  }}
                  className={cn(inputClass, "tabular")}
                />
              </Field>
              <Field label="To'lov" error={errorOf("payment_method")}>
                <Select
                  value={draft.paymentMethod ?? NONE}
                  onValueChange={(value) =>
                    update({ paymentMethod: asPaymentMethod(value) }, "payment_method")
                  }
                >
                  <SelectTrigger aria-label="To'lov" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Ko&apos;rsatilmagan (naqd)</SelectItem>
                    {PAYMENTS.map((method) => (
                      <SelectItem key={method} value={method}>
                        {PAYMENT_LABEL[method]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <p className="text-ink-faint text-meta -mt-2">
              Siz yozgan summa tasdiqlangan hisoblanadi. Mahsulot yoki son o&apos;zgarsa, shubhali summa tasdig&apos;i qayta kerak bo&apos;ladi.
            </p>

            <Field label="Izoh" htmlFor="row-note" error={errorOf("note")} hint="Ixtiyoriy">
              <input
                id="row-note"
                value={draft.note}
                maxLength={ROW_NOTE_MAX}
                onChange={(event) => update({ note: event.target.value }, "note")}
                className={inputClass}
                data-no-translit
              />
            </Field>

            {serverMessage ? (
              <p role="alert" className="bg-danger-soft text-danger text-meta rounded-lg px-3 py-2 font-medium">
                {serverMessage}
              </p>
            ) : null}
          </fieldset>

          <div className="border-line flex justify-end gap-2 border-t px-5 py-3">
            <Button type="button" variant="ghost" disabled={save.isPending} onClick={onClose}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={save.isPending || (touched && !valid)}>
              {save.isPending ? <LoaderCircle className="animate-spin" /> : null}
              Saqlash
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
