"use client";

import { ChevronsUpDown, KeyRound, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ThemeToggle } from "@/components/kit/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MyCredentialsDialog } from "@/features/account/components/my-credentials-dialog";
import { useChiefMe } from "@/features/chief/use-chief-me";
import { regionLabel } from "@/features/orders/regions";
import { credentials } from "@/lib/credentials";
import { initials } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

/**
 * Qayerda turgani: `full` — ochiq yon menyudagi karta (avatar, ism, rol);
 * `rail` — yig'ilgan yon menyu (faqat avatar, menyu o'ngga ochiladi);
 * `compact` — telefonning tepa paneli.
 */
type UserMenuVariant = "full" | "rail" | "compact";

const TRIGGER_BY_VARIANT: Record<UserMenuVariant, string> = {
  full: "bg-rail-hover hover:border-rail-line data-[state=open]:border-rail-line w-full gap-2.5 border border-transparent p-2",
  rail: "hover:bg-rail-hover data-[state=open]:bg-rail-hover size-11 justify-center",
  compact: "hover:bg-rail-hover p-1.5",
};

const MENU_SIDE: Record<UserMenuVariant, "top" | "right" | "bottom"> = { full: "top", rail: "right", compact: "bottom" };

/** Bosh kuryer menyusi: kim, qaysi viloyatlar, mavzu, til va chiqish. */
export function UserMenu({ variant = "full" }: { variant?: UserMenuVariant }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { me } = useChiefMe();
  const router = useRouter();
  const [credentialsOpen, setCredentialsOpen] = useState(false);

  const name = me?.seat.fullName || user?.name || "Bosh kuryer";
  const regions = me?.regions.map(regionLabel).join(", ") ?? "";

  const handleLogout = () => {
    logout();
    // «Chiqish» bosilgan zahoti avto-kirish qaytadan kiritib yubormasin.
    void credentials.preventSilentSignIn();
    router.replace(ROUTES.login);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Profil menyusi"
          className={cn(
            "flex items-center rounded-lg transition-colors duration-(--dur-micro) ease-out",
            "focus-visible:ring-rail-accent focus-visible:ring-offset-rail focus-visible:ring-2 focus-visible:outline-none",
            TRIGGER_BY_VARIANT[variant],
          )}
        >
          <Avatar name={name} className={variant === "compact" ? "size-8" : "size-9"} />
          {variant === "full" ? (
            <>
              <span className="min-w-0 flex-1 text-left">
                <span className="text-rail-ink block truncate text-body font-semibold" data-no-translit>{name}</span>
                <span className="text-rail-ink-muted block truncate text-meta">Bosh kuryer</span>
              </span>
              <ChevronsUpDown className="text-rail-ink-muted size-4 shrink-0" aria-hidden />
            </>
          ) : null}
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" side={MENU_SIDE[variant]} className="w-72">
          <div className="flex items-center gap-3 p-2">
            <Avatar name={name} light className="size-8" />
            <div className="min-w-0">
              <p className="text-ink truncate text-body font-semibold" data-no-translit>{name}</p>
              <p className="text-ink-muted truncate text-meta">{regions || "Bosh kuryer"}</p>
            </div>
          </div>
          <DropdownMenuSeparator />
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <span className="text-ink-muted text-dense">Mavzu</span>
            <ThemeToggle />
          </div>
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <span className="text-ink-muted text-dense">Til</span>
            <LocaleSwitcher />
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCredentialsOpen(true)}>
            <KeyRound />
            Login va parol
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={handleLogout}>
            <LogOut />
            Tizimdan chiqish
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <MyCredentialsDialog open={credentialsOpen} onOpenChange={setCredentialsOpen} />
    </>
  );
}

function Avatar({ name, light = false, className }: { name: string; light?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-fine font-bold",
        light ? "bg-brand-soft text-brand" : "bg-accent/20 text-accent ring-accent/30 ring-1",
        className,
      )}
    >
      {initials(name) || "BK"}
    </span>
  );
}
