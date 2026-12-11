import { RollingNumber } from "@/components/kit/rolling-number";
import { groupThousands } from "@/lib/format";
import { cn } from "@/lib/utils";

/** `lead` — sahifaning yetakchi soni, bitta blokda bittasi. */
export type MoneySize = "lead" | "big" | "title" | "lg" | "dense";

const DIGITS: Record<MoneySize, string> = {
  lead: "text-display sm:text-stat",
  big: "text-h1 sm:text-display",
  title: "text-title",
  lg: "text-lg2 font-semibold",
  dense: "text-dense font-semibold",
};

const UNIT: Record<MoneySize, string> = {
  lead: "text-lg2 sm:text-title",
  big: "text-dense sm:text-lg2",
  title: "text-dense",
  lg: "text-meta",
  dense: "text-meta",
};

/**
 * Pul: son yirik, «so'm» kichik — ko'z birinchi sonni o'qiydi. Server bermagan
 * qiymat (`null`) — «—», hech qachon «0».
 */
export function Money({
  value,
  size = "dense",
  rolling = false,
  className,
}: {
  value: number | null;
  size?: MoneySize;
  /** Sanab o'tsin — faqat yetakchi sonlar uchun. */
  rolling?: boolean;
  className?: string;
}) {
  if (value === null) return <span className={cn(DIGITS[size], className, "text-ink-faint")}>—</span>;
  return (
    <span className={cn("inline-flex items-baseline gap-1 whitespace-nowrap", className)}>
      {rolling ? (
        <RollingNumber value={value} className={DIGITS[size]} />
      ) : (
        <span className={cn("tabular", DIGITS[size])} data-no-translit>
          {groupThousands(value)}
        </span>
      )}{" "}
      <span className={cn("text-ink-muted font-medium", UNIT[size])}>so&apos;m</span>
    </span>
  );
}
