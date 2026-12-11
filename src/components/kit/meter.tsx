import { SPLIT_FILL } from "@/components/kit/split-bar";
import type { SplitTone } from "@/components/kit/split-bar";
import { cn } from "@/lib/utils";

/**
 * Qator ostidagi ingichka chiziq — ro'yxatdagi eng kattasiga nisbatan ulush.
 * Bezak emas, taqqoslash: son yonida yozilgan, shuning uchun ekran o'quvchisidan
 * yashirin. Nol va manfiy qiymat — bo'sh chiziq.
 */
export function Meter({
  value,
  max,
  tone = "brand",
  order = 0,
  className,
}: {
  value: number | null;
  max: number;
  tone?: SplitTone;
  order?: number;
  className?: string;
}) {
  const share = max > 0 ? Math.min(1, Math.max(0, value ?? 0) / max) : 0;
  return (
    <span aria-hidden className={cn("bg-subtle block h-1.5 overflow-hidden rounded-full", className)}>
      <span
        className={cn("bar-reveal block h-full rounded-full transition-[width] duration-500 ease-out", SPLIT_FILL[tone])}
        // Eni — hisoblangan qiymat, token emas.
        style={{ width: `${share * 100}%`, "--fx-i": Math.min(order, 12) } as React.CSSProperties}
      />
    </span>
  );
}

/** Ro'yxatdagi eng katta qiymat — chiziqlar o'lchovi (ekranda yozilmaydi). */
export function meterMax(values: readonly (number | null)[]): number {
  return values.reduce<number>((max, value) => Math.max(max, value ?? 0), 0);
}
