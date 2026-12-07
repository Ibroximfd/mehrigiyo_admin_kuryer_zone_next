"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, FileUp, LoaderCircle, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/kit/field";
import { FilterChips } from "@/components/kit/filter-chips";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { FieldErrors } from "@/features/chief/order-action-rules";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { downloadTemplate, uploadImport } from "../api";
import { parserStatusNote } from "../codes";
import { importErrorText, importFailure } from "../failure";
import { logisticsHint } from "../filials";
import type { ParserChoice } from "../types";
import { ACCEPTED_FILES, UPLOAD_FIELDS, UPLOAD_NOTE_MAX, uploadErrors } from "../upload-rules";
import type { UploadField } from "../upload-rules";
import { useParserStatus } from "../use-import";
import { useImportFilials } from "../use-import-filials";

const PARSER_OPTIONS: { value: ParserChoice; label: string }[] = [
  { value: "auto", label: "Avto" },
  { value: "ai", label: "AI" },
  { value: "template", label: "Shablon" },
];

/**
 * Fayl yuklash (javob 189 §1.1): fayl, izoh va o'qish yo'li (sukut «Avto»).
 * Filial tanlanmaydi — oyna filial vidjetidan shu filial bilan ochiladi; yetkazish
 * sanasi ham so'ralmaydi — u fayldagi zakaz qatorida (egasi, 2026-12-06). Server faylni fonda o'qiydi — javob kelishi bilan ko'rib
 * chiqish sahifasi ochiladi (u o'zi holatni so'rab turadi). AI ishlamasa
 * oyna oldindan aytadi va shablonni yuklab olishni taklif qiladi.
 */
export function UploadDialog({
  filial,
  onClose,
  onCreated,
}: {
  filial: { id: number; name: string };
  onClose: () => void;
  onCreated: (importId: number) => void;
}) {
  const queryClient = useQueryClient();
  const parserStatus = useParserStatus(true);
  const aiNote = parserStatusNote(parserStatus.data ?? null);
  // 206 §3: zakazlar tanlangan filial logistikasi doskasiga tushadi — oynada aytiladi.
  const importFilials = useImportFilials();
  const logistics = logisticsHint(importFilials?.find((item) => item.id === filial.id));

  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [parser, setParser] = useState<ParserChoice>("auto");
  const [dragOver, setDragOver] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<UploadField>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);

  const formErrors = uploadErrors({ file, filialId: filial.id, note, parser });
  const valid = Object.keys(formErrors).length === 0;
  const errorOf = (field: UploadField) => (touched ? formErrors[field] : undefined) ?? serverErrors[field];
  const clearServer = (field: UploadField) => {
    setServerErrors((errors) => ({ ...errors, [field]: undefined }));
    setServerMessage(null);
  };

  const upload = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("Forma to'liq emas");
      return uploadImport({ file, filialId: filial.id, note, parser });
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.chiefImports });
      if (created.sameFileImport) {
        const before = created.sameFileImport;
        toast.warning("Bu fayl shu filialga avval ham yuklangan", {
          description: [
            `#${before.id}`,
            before.at ? formatDateTime(before.at) : null,
            before.created !== null ? `${before.created} ta zakaz yaratilgan` : null,
            "Takror qatorlar ko'rib chiqishda belgilanadi",
          ]
            .filter(Boolean)
            .join(" · "),
        });
      } else {
        toast.success("Fayl yuklandi — server o'qiyapti");
      }
      onCreated(created.id);
    },
    onError: (error) => {
      const failure = importFailure(error, UPLOAD_FIELDS, "Faylni yuklashda xatolik");
      setServerErrors(failure.fields);
      setServerMessage(failure.message);
    },
  });

  const template = useMutation({
    mutationFn: () => downloadTemplate(filial.id),
    onSuccess: (name) => toast.success("Shablon yuklab olindi", { description: name }),
    onError: (error) => toast.error(importErrorText(error, "Shablonni yuklab bo'lmadi")),
  });

  const pickFile = (next: File | null) => {
    setFile(next);
    clearServer("file");
  };

  return (
    <Dialog open onOpenChange={(next) => (next || upload.isPending ? null : onClose())}>
      <DialogContent className="sm:max-w-lg">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            setServerMessage(null);
            if (valid && !upload.isPending) upload.mutate();
          }}
        >
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="text-brand size-4" aria-hidden />
            Fayldan zakaz yuklash
          </DialogTitle>
          <DialogDescription>
            Filialdan kelgan Excel ro&apos;yxat. Server o&apos;qiydi, siz ko&apos;rib chiqib tasdiqlaysiz — tasdiqsiz zakaz
            yaratilmaydi.
          </DialogDescription>

          {aiNote ? (
            <p role="status" className="bg-warn-soft text-warn text-meta mt-4 flex items-start gap-2 rounded-lg px-3 py-2 font-medium">
              <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{aiNote}</span>
            </p>
          ) : null}

          <fieldset className="mt-4 flex flex-col gap-3" disabled={upload.isPending}>
            {/* Filial vidjetdan keladi; server uni rad etsa (`filial_id`) — xato shu yerda. */}
            <Field label="Filial" error={errorOf("filial_id")} hint={logistics}>
              <p className="text-ink text-dense font-medium" data-no-translit>
                {filial.name}
              </p>
            </Field>

            <Field label="Fayl" error={errorOf("file")} hint=".xlsx yoki .csv, 10 MB gacha, 2000 qatorgacha">
              <label
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragOver(false);
                  pickFile(event.dataTransfer.files.item(0));
                }}
                className={cn(
                  "border-border-control/60 bg-surface hover:border-brand flex cursor-pointer items-center gap-3 rounded-lg border border-dashed px-3 py-3 transition-colors",
                  dragOver && "border-brand bg-brand-soft",
                  errorOf("file") && "border-danger",
                )}
              >
                <FileSpreadsheet className="text-ink-faint size-5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">
                  {file ? (
                    <span className="text-ink text-dense block truncate font-medium" data-no-translit>
                      {file.name}
                    </span>
                  ) : (
                    <span className="text-ink-muted text-dense">Faylni tanlang yoki shu yerga tashlang</span>
                  )}
                </span>
                <input
                  type="file"
                  accept={ACCEPTED_FILES}
                  className="sr-only"
                  onChange={(event) => pickFile(event.target.files?.item(0) ?? null)}
                />
              </label>
            </Field>

            <Field label="O'qish yo'li" error={errorOf("parser")}>
              <FilterChips
                label="O'qish yo'li"
                options={PARSER_OPTIONS}
                value={parser}
                onChange={(value) => {
                  setParser(value);
                  clearServer("parser");
                }}
              />
            </Field>
            <p className="text-ink-faint text-meta -mt-1">
              «Avto» — AI ishlasa AI, ishlamasa shablon bo&apos;yicha. Fayl odatda bir necha soniyada o&apos;qiladi, shablonga aynan mos fayl — AI&apos;siz.
            </p>

            <Field label="Izoh" htmlFor="import-note" error={errorOf("note")} hint="Ixtiyoriy">
              <input
                id="import-note"
                value={note}
                maxLength={UPLOAD_NOTE_MAX}
                aria-invalid={Boolean(errorOf("note"))}
                onChange={(event) => {
                  setNote(event.target.value);
                  clearServer("note");
                }}
                className={inputClass}
              />
            </Field>
          </fieldset>

          {serverMessage ? (
            <p role="alert" className="bg-danger-soft text-danger text-meta mt-4 rounded-lg px-3 py-2 font-medium">
              {serverMessage}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={template.isPending}
              onClick={() => template.mutate()}
            >
              {template.isPending ? <LoaderCircle className="animate-spin" /> : <Download />}
              Shablonni yuklab olish
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" disabled={upload.isPending} onClick={onClose}>
                Bekor qilish
              </Button>
              <Button type="submit" disabled={upload.isPending || (touched && !valid)}>
                {upload.isPending ? <LoaderCircle className="animate-spin" /> : <FileUp />}
                Yuklash
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
