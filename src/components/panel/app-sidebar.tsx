"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { BrandLogo } from "@/components/brand-logo";
import { DemoBadge } from "@/components/demo-badge";
import { isNavActive, type NavItem } from "@/components/panel/nav";
import { useNavItems } from "@/components/panel/use-nav-items";
import { UserMenu } from "@/components/panel/user-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AcademyNavBadge } from "@/features/academy/components/academy-nav-badge";
import { UrgentNavBadge } from "@/features/chief/components/urgent-nav-badge";
import { TransferNavBadge } from "@/features/courier-transfer/components/transfer-nav-badge";
import { ChatNavBadge } from "@/features/staff-chat/components/chat-nav-badge";
import { SERVER_NAME } from "@/lib/api-constants";
import { DEMO_MODE } from "@/lib/demo/mode";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

/**
 * Yon menyu («Taklif A», egasi 2026-12-01). Ochiq holatda ikonka + nom,
 * yig'ilganda faqat ikonka (nom — tooltipda, sanagich — burchakda). Yig'ish va
 * ochish tugmasi ikkala holatda ham bir joyda: menyuning o'ng chetida, logotip
 * qatorida; klaviaturada Ctrl+B (`use-sidebar-shortcut.ts`). Holat brauzerda
 * saqlanadi (`ui-store`).
 *
 * Logotip, ikonkalar va avatar ikkala holatda ham bir xil gorizontal o'rinda
 * (chapdan hisoblanadi, markazlanmaydi) — kenglik o'zgarayotganda sakramaydi.
 *
 * `forceExpanded` — telefondagi surilma menyu: doim ochiq, tugmasiz, butun
 * kenglikda.
 */
export function AppSidebar({
  onNavigate,
  forceExpanded = false,
}: {
  onNavigate?: () => void;
  forceExpanded?: boolean;
}) {
  const pathname = usePathname();
  const navItems = useNavItems();
  const storedCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const collapsed = !forceExpanded && storedCollapsed;
  // Tashqi qatlam ham, tarkib ham shu kenglikda: 264px ochiq, 68px yig'ilgan.
  const widthClass = forceExpanded ? "w-full" : collapsed ? "w-17" : "w-66";

  return (
    // `z-index` faqat tugmada: butun menyu ko'tarilsa, sahifadagi suzuvchi qatlamlar
    // (tanlov paneli) bilan tartibi o'zgarardi.
    <div className={cn("relative h-full transition-[width] duration-(--dur-standard) ease-out", widthClass)}>
      {/* DOM'da birinchi — Tab bilan eng avval shu tugmaga tushiladi. */}
      {forceExpanded ? null : <SidebarToggle collapsed={collapsed} onToggle={toggleSidebar} />}

      {/* Uch qatlam: tashqi — kenglik animatsiyasi (tugma kesilmaydi); o'rta — fon va
          kesish; ichki — tarkib darhol yakuniy kenglikda, shuning uchun ochilayotganda
          nomlar «…» bilan qisqarmaydi, shunchaki ochilib boradi. */}
      <div className="bg-rail rail-grad h-full overflow-hidden">
        <div className={cn("flex h-full flex-col", widthClass)}>
          <SidebarBrand collapsed={collapsed} />

          <nav
            aria-label="Asosiy menyu"
            className="scrollbar-none flex min-h-0 flex-1 flex-col items-start gap-0.5 overflow-y-auto px-3 py-1"
          >
            {navItems.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                active={isNavActive(pathname, item)}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            ))}
          </nav>

          <div className="shrink-0 p-3">
            <UserMenu variant={collapsed ? "rail" : "full"} />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Yig'ish/ochish tugmasi — menyu chetining ustida, ikkala holatda bir xil
 * joyda. Ko'rinishi 28px, bosiladigan maydoni (`before`) 40px. Fokus halqasi
 * umumiy (brend) — tugma to'q menyu va och sahifa ustida baravar turadi.
 * `z-30` — sahifaga chiqib turgan yarmi yopishqoq sarlavha (`z-20`) ostida qolmasin.
 */
function SidebarToggle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const label = collapsed ? "Menyuni ochish" : "Menyuni yig'ish";
  const Icon = collapsed ? ChevronRight : ChevronLeft;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onToggle}
          aria-label={label}
          className={cn(
            "bg-rail-elevated shadow-e2 absolute top-4.5 -right-3.5 z-30 flex size-7 items-center justify-center rounded-full border",
            "transition-colors duration-(--dur-micro) ease-out before:absolute before:-inset-1.5",
            "hover:border-rail-accent hover:bg-rail-accent hover:text-rail",
            collapsed ? "border-rail-accent text-rail-accent" : "border-rail-line text-rail-ink",
          )}
        >
          <Icon className="size-3.5" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        {label}
        <kbd className="font-sans opacity-70">Ctrl B</kbd>
      </TooltipContent>
    </Tooltip>
  );
}

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={cn("flex h-16 shrink-0 items-center gap-2.5 pl-4", !collapsed && "pr-6")}>
      <span className="relative size-9 shrink-0">
        <BrandLogo size={40} priority className="size-9 rounded-lg ring-1 ring-white/10" />
        {/* Yig'ilganda ham test/demo belgisi yo'qolmaydi — logotip ostida. */}
        {collapsed ? <EnvBadge className="absolute -bottom-2.5 left-1/2 -translate-x-1/2" /> : null}
      </span>
      {collapsed ? null : (
        <div className="min-w-0 flex-1">
          <p className="text-rail-ink truncate text-body font-semibold">Mehrigiyo</p>
          <p className="text-rail-ink-muted text-micro flex items-center gap-1 truncate tracking-normal">
            Bosh kuryer
            <EnvBadge className="ml-0.5" />
          </p>
        </div>
      )}
    </div>
  );
}

/** Demo yoki test serverida ishlayotganini adashtirmaslik uchun belgi; prodda hech narsa. */
function EnvBadge({ className }: { className?: string }) {
  if (DEMO_MODE) return <DemoBadge className={className} />;
  if (SERVER_NAME === "prod") return null;
  return (
    <span className={cn("bg-warn-soft text-warn shrink-0 rounded px-1.5 py-px text-fine font-bold tracking-wide uppercase", className)}>
      {SERVER_NAME}
    </span>
  );
}

function SidebarLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    // Tooltip doim o'ralgan (ochiq holatda yashirin): daraxt o'zgarmaydi, shuning
    // uchun Ctrl+B bosilganda havoladagi klaviatura fokusi yo'qolmaydi.
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex h-10 shrink-0 items-center gap-3 rounded-lg px-3 text-body",
            "transition-colors duration-(--dur-micro) ease-out",
            // Fokus halqasi to'q fonda o'qiladi, oraliq — menyu rangida.
            "focus-visible:ring-rail-accent focus-visible:ring-offset-rail focus-visible:ring-2 focus-visible:outline-none",
            collapsed ? "w-11" : "w-full",
            active
              ? "bg-rail-elevated text-rail-ink font-semibold"
              : "text-rail-ink-muted hover:bg-rail-hover hover:text-rail-ink font-medium",
          )}
        >
          <item.Icon className={cn("size-4.5 shrink-0", active && "text-rail-accent")} aria-hidden />
          <span className={collapsed ? "sr-only" : "min-w-0 flex-1 truncate"}>{item.label}</span>
          {item.badge === "urgent" ? (
            <UrgentNavBadge surface="rail" className={collapsed ? "absolute top-0 right-0 h-4 min-w-4 px-1" : undefined} />
          ) : null}
          {item.badge === "chat" ? (
            <ChatNavBadge surface="rail" className={collapsed ? "absolute top-0 right-0 h-4 min-w-4 px-1" : undefined} />
          ) : null}
          {item.badge === "academy" ? (
            <AcademyNavBadge surface="rail" className={collapsed ? "absolute top-0 right-0 h-4 min-w-4 px-1" : undefined} />
          ) : null}
          {item.badge === "transfer" ? (
            <TransferNavBadge surface="rail" className={collapsed ? "absolute top-0 right-0 h-4 min-w-4 px-1" : undefined} />
          ) : null}
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" hidden={!collapsed}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}
