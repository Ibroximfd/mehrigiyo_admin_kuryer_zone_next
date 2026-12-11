import { describe, expect, it } from "vitest";

import { mapSalesCenters } from "@/features/sales-centers/types";
import { filterQuery } from "@/lib/filter-memory";

import { branchesOf, resolveBranch } from "./branches";

/** Prod holati (hujjat 216): Qo'qon logistikasi — uch call-markaz, qolganlari bittadan. */
const CENTERS = mapSalesCenters([
  { id: 2, name: "Mehrigiyo Qo'qon 1", is_hub: true },
  { id: 3, name: "Mehrigiyo Qo'qon 2" },
  { id: 6, name: "Mehrigiyo Qo'qon 3" },
  { id: 1, name: "Mehrigiyo Toshkent" },
  { id: 8, name: "Qo'qon Alato" },
]);
const CARDS = [
  { filial: { id: 2, name: "Qo'qon filiali" }, centerIds: [2, 3, 6] },
  { filial: { id: 1, name: "Mehrigiyo Toshkent" }, centerIds: [1] },
  { filial: { id: 8, name: "Qo'qon Alato" }, centerIds: [8] },
];
const BRANCHES = branchesOf(CARDS, CENTERS);
const pick = (branch: number | null, center: number | null = null) => resolveBranch({ branch, center }, BRANCHES)?.salesFilial ?? null;

describe("filial filtri (egasi, 2026-12-11)", () => {
  it("filiallar — «Filiallar hisoboti» kartalari tartibida; Qo'qon uch markazi bilan", () => {
    expect(BRANCHES.map((branch) => [branch.id, branch.name, branch.centers.map((center) => center.name)])).toEqual([
      [2, "Qo'qon filiali", ["Mehrigiyo Qo'qon 1", "Mehrigiyo Qo'qon 2", "Mehrigiyo Qo'qon 3"]],
      [1, "Mehrigiyo Toshkent", ["Mehrigiyo Toshkent"]],
      [8, "Qo'qon Alato", ["Qo'qon Alato"]],
    ]);
  });

  it("hech bir kartada yo'q markaz yo'qolmaydi — o'zi filial bo'lib oxirida", () => {
    const branches = branchesOf(CARDS.slice(0, 2), CENTERS);
    expect(branches.at(-1)).toEqual({ id: 8, name: "Qo'qon Alato", centers: [{ id: 8, name: "Qo'qon Alato" }] });
  });

  it("kartalar yo'q (eski server) yoki bitta — har markaz alohida", () => {
    expect(branchesOf(null, CENTERS).map((branch) => branch.id)).toEqual([2, 3, 6, 1, 8]);
    expect(branchesOf(CARDS.slice(0, 1), CENTERS.slice(0, 3)).map((branch) => branch.id)).toEqual([2, 3, 6]);
    // Bitta filial — tanlov yo'q.
    expect(resolveBranch({ branch: 2, center: null }, branchesOf(null, CENTERS.slice(0, 1)))).toBeNull();
  });

  it("serverga `sales_filial`: filial — hamma markazi, ichidagi markaz — o'zi", () => {
    expect(pick(null)).toBeNull();
    expect(pick(2)).toBe("2,3,6");
    expect(pick(2, 2)).toBe("2");
    expect(pick(2, 3)).toBe("3");
    expect(pick(8)).toBe("8");
    // Begona markaz (Alato ichida Qo'qon 2 yo'q) e'tiborga olinmaydi; noma'lum filial — hammasi.
    expect(pick(8, 3)).toBe("8");
    expect(pick(99)).toBeNull();
  });

  it("eski havola `?center=` — o'sha markaz kirgan filial", () => {
    expect(pick(null, 3)).toBe("3");
    expect(pick(null, 8)).toBe("8");
  });

  it("tanlov davr bilan birga filtr xotirasida qoladi", () => {
    expect(filterQuery("?p=week&branch=2&center=3")).toBe("p=week&branch=2&center=3");
  });
});
