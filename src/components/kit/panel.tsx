import { cn } from "@/lib/utils";

/**
 * Bo'lim kartasi: sarlavha va kontent bitta sirtda. Sarlavhasiz — oddiy karta.
 */
export function Panel({
  title,
  hint,
  action,
  children,
  className,
}: {
  title?: string;
  /** Sarlavha yonidagi qisqa izoh. */
  hint?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-line bg-surface shadow-e1 flex min-w-0 flex-col rounded-2xl border", className)}>
      {title ? (
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-ink text-lg2 font-semibold">{title}</h2>
            {hint ? <p className="text-ink-muted mt-0.5 text-meta">{hint}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/**
 * Sahifaning yetakchi bloki — yon panel bilan bir oiladagi to'q ko'k sirt,
 * ekranda bitta. Ichida qorong'i rejim tokenlari ishlaydi (`dark`): matn,
 * chiziq va holat ranglari shu sirtga mos kontrastda, alohida variant kerak emas.
 */
export function HeroPanel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("dark bg-rail rail-grad text-ink shadow-e3 relative isolate overflow-hidden rounded-3xl p-5 sm:p-7", className)}>
      {children}
    </section>
  );
}
