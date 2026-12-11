import { Money } from "@/components/kit/money";
import { cn } from "@/lib/utils";

export type SumTerm = {
  key: string;
  /** Oldingi hadga nisbatan amal. Birinchi hadda yo'q. */
  sign?: "+" | "−" | "=";
  label: string;
  hint?: string | null;
  value: number | null;
  /** Natija — ajratilgan fonda, yirikroq. */
  result?: boolean;
  tone?: "ok" | "warn";
};

const RESULT_TONE = {
  default: "bg-brand-soft text-ink",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
} as const;

/**
 * Hisob qatori: «bor + keldi − ketdi = qoldi» — son qayerdan chiqqani bir
 * qarashda ko'rinadi. Keng joyda yonma-yon, torida chek kabi ustma-ust.
 * Har had serverniki; belgilar faqat bog'lanishni ko'rsatadi, sayt hisoblamaydi.
 */
export function SumLine({ terms, className }: { terms: readonly SumTerm[]; className?: string }) {
  return (
    <div className={cn("@container", className)}>
      <ul className="flex flex-col gap-1 @3xl:flex-row @3xl:items-stretch @3xl:gap-2">
        {terms.map((term, index) => (
          <li
            key={term.key}
            className={cn(
              "sum-step flex items-center gap-3 @3xl:gap-2",
              term.result ? "mt-1 @3xl:mt-0 @3xl:flex-[1.2]" : "@3xl:flex-1",
            )}
            style={{ "--fx-i": index } as React.CSSProperties}
          >
            <span
              aria-hidden
              className={cn(
                "text-ink-muted flex size-6 shrink-0 items-center justify-center text-lg2 font-semibold",
                // Birinchi hadda belgi yo'q: chekda joyi turadi, qatorda — yo'q.
                !term.sign && "@3xl:hidden",
              )}
            >
              {term.sign ?? ""}
            </span>
            <span
              className={cn(
                "flex min-w-0 flex-1 items-baseline justify-between gap-x-3 gap-y-0.5 rounded-xl py-1.5 @3xl:flex-col @3xl:justify-center @3xl:self-stretch @3xl:px-3 @3xl:py-2.5",
                term.result ? cn("px-3 py-2.5", RESULT_TONE[term.tone ?? "default"]) : "@3xl:bg-subtle",
              )}
            >
              <span className={cn("min-w-0 text-dense @3xl:text-meta", term.result ? "font-semibold" : "text-ink-muted")}>
                {term.label}
                {term.hint ? <span className="block text-fine font-normal opacity-80">{term.hint}</span> : null}
              </span>
              <Money
                value={term.value}
                size={term.result ? "title" : "lg"}
                className={cn(!term.result && term.tone === "ok" && "text-ok", !term.result && term.tone === "warn" && "text-warn")}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
