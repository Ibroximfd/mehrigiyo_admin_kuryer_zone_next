import type { SalesCenter } from "@/features/sales-centers/types";

/**
 * «Sotuv jadvali» filial filtri (egasi, 2026-12-11): «hamma mahsulot bitta jadvalda
 * emas — filial tanlansa shu filialning kunlik sotuvi». Filial = LOGISTIKA —
 * «Filiallar hisoboti» kartasi (hujjat 216): Qo'qon kartasi uch call-markazni
 * (2, 3, 6) jamlaydi, Toshkent, Toshkent-2 va Alato — bittadan. Serverga kartaning
 * hamma markazi yuboriladi: `sales_filial=2,3,6` (136 §1) — sonlar serverda
 * bo'linadi, sayt hech narsa qo'shmaydi. Ichidagi bitta markaz ham tanlanadi. Sof modul.
 */
export type BranchCenter = { id: number; name: string };
export type SalesBranch = { id: number; name: string; centers: BranchCenter[] };

/** Karta: filial va unga kirgan markazlar (`center_ids`; eski server — bo'sh). */
export type BranchCard = { filial: { id: number; name: string }; centerIds: readonly number[] };

/**
 * Filiallar ro'yxati — kartalar tartibida. `cards: null` (server kartalarni
 * bermaydi) yoki bitta karta — har markaz alohida filial. Hech bir kartada
 * yo'q markaz yo'qolmaydi: oxirida o'zi filial bo'lib turadi.
 */
export function branchesOf(cards: readonly BranchCard[] | null, centers: readonly SalesCenter[]): SalesBranch[] {
  const centerOf = (id: number): BranchCenter => ({ id, name: centers.find((center) => center.id === id)?.name ?? `#${id}` });
  const single = (center: BranchCenter): SalesBranch => ({ ...center, centers: [center] });
  if (!cards || cards.length < 2) return centers.map(({ id, name }) => single({ id, name }));
  const branches = cards.map(
    ({ filial, centerIds }): SalesBranch =>
      centerIds.length > 1
        ? { id: filial.id, name: filial.name, centers: centerIds.map(centerOf) }
        : single({ id: centerIds[0] ?? filial.id, name: filial.name }),
  );
  const covered = new Set(branches.flatMap((branch) => branch.centers.map((center) => center.id)));
  return [...branches, ...centers.filter((center) => !covered.has(center.id)).map(({ id, name }) => single({ id, name }))];
}

/** URLdagi tanlov: filial va (bo'lsa) uning bitta markazi. */
export type BranchSelection = { branch: number | null; center: number | null };

export type ResolvedBranch = {
  branch: SalesBranch;
  /** Filial ichidagi bitta markaz; `null` — filialning hammasi. */
  center: BranchCenter | null;
  /** Serverga: `sales_filial` — bitta yoki vergulli ro'yxat. */
  salesFilial: string;
};

/**
 * Tanlov → filial. Eski havola `?center=3` (filialsiz) ham ishlaydi: shu markaz
 * kirgan filial ochiladi. Ro'yxatda yo'q id yoki tanlov yo'q — `null` (hamma filial).
 */
export function resolveBranch(selected: BranchSelection, branches: readonly SalesBranch[]): ResolvedBranch | null {
  if (branches.length < 2) return null;
  const holds = (branch: SalesBranch) => branch.centers.some((center) => center.id === selected.center);
  const branch =
    branches.find((item) => item.id === selected.branch) ??
    (selected.branch === null && selected.center !== null ? branches.find(holds) : undefined);
  if (!branch) return null;
  const center = branch.centers.length > 1 ? (branch.centers.find((item) => item.id === selected.center) ?? null) : null;
  const ids = center ? [center.id] : branch.centers.map((item) => item.id);
  return { branch, center, salesFilial: ids.join(",") };
}
