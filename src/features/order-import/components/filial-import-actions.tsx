"use client";

import { FileUp, History } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";

import { UploadDialog } from "./upload-dialog";

/**
 * Filial vidjetidagi fayldan yuklash (egasi, 2026-12-06): filial tanlanmaydi —
 * oyna shu filial bilan joyida ochiladi, yuklash yaratilgach ko'rib chiqish
 * sahifasi. «Yuklashlar» — shu filialning yuklashlar tarixi.
 */
export function FilialImportActions({
  filial,
  size = "default",
}: {
  filial: { id: number; name: string };
  size?: "default" | "sm";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)}>
        <FileUp />
        Fayl yuklash
      </Button>
      <Button variant="ghost" size={size} asChild>
        <Link href={ROUTES.importHistory(filial.id)}>
          <History />
          Yuklashlar
        </Link>
      </Button>
      {open ? (
        <UploadDialog
          filial={filial}
          onClose={() => setOpen(false)}
          onCreated={(importId) => router.push(ROUTES.importDetail(importId))}
        />
      ) : null}
    </>
  );
}
