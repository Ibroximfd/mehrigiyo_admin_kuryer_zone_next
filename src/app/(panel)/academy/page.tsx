"use client";

import { Suspense } from "react";

import { AcademyPage } from "@/features/academy/components/academy-page";

/**
 * «Qo'llanma» — video darsliklar (hujjat 183/184, javob 194). Dopusksiz:
 * qaysi dars ko'rinishini faqat server hal qiladi. Ochiq dars — `?dars=<id>`.
 */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <AcademyPage />
    </Suspense>
  );
}
