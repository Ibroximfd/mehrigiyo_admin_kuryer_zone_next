"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

import { FILIAL_NAME_MAX } from "../names";

/**
 * Filial nomini faqat o'z ekranida o'zgartirish (178 G.1 A4). Bo'sh qoldirilsa —
 * rasmiy nom qaytadi. Excel va server rasmiy nomni ishlatadi.
 */
export function RenameButton({
  filial,
  current,
  onRename,
}: {
  filial: { id: number; name: string };
  /** Hozir ko'rinayotgan nom (o'z nomi yoki rasmiy). */
  current: string;
  onRename: (filial: { id: number; name: string }, value: string) => boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="icon-sm" variant="ghost" aria-label={`${filial.name}: nomini o'zgartirish`} onClick={() => setOpen(true)}>
        <Pencil />
      </Button>
      {open ? <RenameDialog filial={filial} current={current} onRename={onRename} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function RenameDialog({
  filial,
  current,
  onRename,
  onClose,
}: {
  filial: { id: number; name: string };
  current: string;
  onRename: (filial: { id: number; name: string }, value: string) => boolean;
  onClose: () => void;
}) {
  const [value, setValue] = useState(current === filial.name ? "" : current);
  const save = () => {
    if (!onRename(filial, value)) {
      toast.error("Saqlab bo'lmadi — sozlamalar hajmi chegarada");
      return;
    }
    toast.success(value.trim() ? "Nom saqlandi" : "Rasmiy nom qaytdi");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <DialogTitle>Filial nomi</DialogTitle>
          <DialogDescription>
            {"Faqat sizning ekraningizda. Rasmiy nom: "}
            <span className="text-ink font-medium" data-no-translit>
              {filial.name}
            </span>
          </DialogDescription>
          <Field
            label="Ekrandagi nom"
            htmlFor="filial-local-name"
            className="mt-4"
            hint="Bo'sh qoldirsangiz — rasmiy nom ko'rinadi. Excel'da doim rasmiy nom."
          >
            <input
              id="filial-local-name"
              value={value}
              maxLength={FILIAL_NAME_MAX}
              placeholder={filial.name}
              onChange={(event) => setValue(event.target.value)}
              className={inputClass}
              autoFocus
              data-no-translit
            />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
