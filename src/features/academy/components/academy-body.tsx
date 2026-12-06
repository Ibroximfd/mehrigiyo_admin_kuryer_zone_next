import { cn } from "@/lib/utils";

/** Sahifa tanasi — saytdagi boshqa bo'limlar bilan bir xil chet bo'shlig'i. */
export function AcademyBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("px-4 py-4 sm:px-6 sm:py-5", className)}>{children}</div>;
}
