"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/kit/page-header";
import { Button } from "@/components/ui/button";
import { ChiefGate } from "@/features/chief/components/chief-gate";
import { ImportsView } from "@/features/order-import/components/imports-view";
import { ROUTES } from "@/lib/routes";

/**
 * Fayldan yuklash (hujjat 178-B, javob 189): filial Excel ro'yxati → ko'rib chiqish → zakazlar.
 * Menyuda alohida bo'lim emas — «Filiallar hisoboti»dagi filial vidjetidan ochiladi (egasi, 2026-12-06).
 */
export default function ImportsPage() {
  return (
    <>
      <PageHeader
        title="Fayldan yuklash"
        description="Filialdan kelgan Excel ro'yxatni zakazga aylantirish"
        actions={
          <Button variant="ghost" asChild>
            <Link href={ROUTES.filials}>
              <ArrowLeft />
              Filiallar hisoboti
            </Link>
          </Button>
        }
      />
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <ChiefGate>{() => <ImportsView />}</ChiefGate>
      </div>
    </>
  );
}
