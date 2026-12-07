import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import { createHandover } from "./api";
import { carryInNote, chainStartLabel, settlementsView } from "./display";
import { handoverChoices, handoverFailure } from "./handover";
import { mapFilialReport } from "./types";

afterEach(() => {
  vi.restoreAllMocks();
});

const QOQON = { id: 2, name: "TEST Qo'qon 1" };
const TOSHKENT = { id: 1, name: "TEST Toshkent 1" };

describe("hujjat 206 §2: `hub_settlements[]` — har logistika zanjiri", () => {
  const report = mapFilialReport({
    filials: [],
    hub_settlement: { filial_ids: [2], opening_debt: 1, closing_debt: 1 },
    hub_settlements: [
      {
        logistics: QOQON,
        opening_debt: 0,
        due_amount: 500_000,
        due_total: 500_000,
        handed_over: 0,
        closing_debt: 500_000,
        chain_since: "2026-12-07",
        chain_start: { since: "2026-12-07", note: "TEST egasi: eski qarz 0" },
        cutover_carry_in: 0,
      },
      { logistics: TOSHKENT, opening_debt: 0, due_amount: 300_000, due_total: 300_000, handed_over: 100_000, closing_debt: 200_000, chain_since: "2026-12-07", chain_start: null, cutover_carry_in: null },
      // Logistikasiz element — qaysi zanjir ekani noma'lum, tashlanadi.
      { opening_debt: 9 },
    ],
  });

  it("har logistika alohida, server tartibida; sonlar serverniki", () => {
    expect(report.hubSettlements?.map((hub) => hub.logistics?.name)).toEqual(["TEST Qo'qon 1", "TEST Toshkent 1"]);
    expect(report.hubSettlements?.[0]).toMatchObject({
      dueTotal: 500_000,
      closingDebt: 500_000,
      chainSince: "2026-12-07",
      chainStart: { since: "2026-12-07", note: "TEST egasi: eski qarz 0" },
      cutoverCarryIn: 0,
    });
    expect(report.hubSettlements?.[1]).toMatchObject({ handedOver: 100_000, closingDebt: 200_000, chainStart: null, cutoverCarryIn: null });
  });

  it("yangi kalit bor — logistika kartalari (eski yagona blok emas); ikkalasi ham bo'sh — bo'sh holat", () => {
    expect(settlementsView(report)).toMatchObject({ perLogistics: true });
    expect(settlementsView(report)?.items).toHaveLength(2);
    expect(settlementsView(mapFilialReport({ hub_settlements: [] }))).toEqual({ perLogistics: true, items: [] });
  });

  it("logistikali karta yo'q (bo'sh yoki hammasi logistikasiz), eski blok bor — server qarzi yashirilmaydi", () => {
    const empty = mapFilialReport({ hub_settlements: [], hub_settlement: { filial_ids: [2], closing_debt: 823_000 } });
    expect(settlementsView(empty)).toMatchObject({ perLogistics: false, items: [{ closingDebt: 823_000 }] });
    const unnamed = mapFilialReport({ hub_settlements: [{ logistics: null, closing_debt: 823_000 }], hub_settlement: { closing_debt: 823_000 } });
    expect(settlementsView(unnamed)).toMatchObject({ perLogistics: false, items: [{ closingDebt: 823_000 }] });
  });

  it("eski server (`hub_settlements` yo'q) — yagona hub bloki; ikkalasi ham yo'q — chizilmaydi", () => {
    const old = mapFilialReport({ hub_settlement: { filial_ids: [2], closing_debt: 25 } });
    expect(old.hubSettlements).toBeNull();
    expect(settlementsView(old)).toMatchObject({ perLogistics: false, items: [{ closingDebt: 25, logistics: null }] });
    expect(settlementsView(mapFilialReport({}))).toBeNull();
  });

  it("zanjir boshi belgisi va kesim izohi; `0`/`null` — izohsiz", () => {
    expect(chainStartLabel({ since: "2026-12-07", note: null })).toBe("Zanjir 07.12.2026 dan (eski qarz hisobga olinmaydi)");
    expect(carryInNote(823_000)).toContain("823");
    expect(carryInNote(0)).toBeNull();
    expect(carryInNote(null)).toBeNull();
  });
});

describe("hujjat 206 «Qo'shimcha»: «Topshirdim» — `400 filial_required` tanlovi", () => {
  const required = new ApiError(
    "Filialni tanlang",
    400,
    {
      code: "filial_required",
      fields: { filials: [{ id: 2, name: "TEST Qo'qon 1", to_hand_over: 500_000 }, { id: 1, name: "TEST Toshkent 1", to_hand_over: 300_000 }, { name: "idsiz" }] },
    },
    "filial_required",
  );

  it("ro'yxat har logistika qarzi bilan (server soni), id siz element tashlanadi", () => {
    expect(handoverChoices(required.data)).toEqual([
      { id: 2, name: "TEST Qo'qon 1", toHandOver: 500_000 },
      { id: 1, name: "TEST Toshkent 1", toHandOver: 300_000 },
    ]);
    const failure = handoverFailure(required, "x");
    expect(failure).toMatchObject({ message: null, stale: false });
    expect(failure.choices).toHaveLength(2);
  });

  it("ro'yxatsiz `filial_required` — matn va yangilash; boshqa xatoda tanlov yo'q", () => {
    expect(handoverFailure(new ApiError("x", 400, { code: "filial_required" }, "filial_required"), "x")).toMatchObject({ choices: null, stale: true });
    expect(handoverFailure(new ApiError("x", 400, { code: "date_in_future" }, "date_in_future"), "x").choices).toBeNull();
  });

  it("oqim: birinchi so'rov `filial_id` siz → 400 tanlov → tanlangani `filial_id` bilan, o'sha `client_action_id`", async () => {
    const post = vi.spyOn(api, "post").mockRejectedValueOnce(required).mockResolvedValueOnce({ handover: { id: 5, date: "2026-12-07", amount: 300_000 }, money: { closing_debt: 0 } });
    const range = { dateFrom: "2026-12-07", dateTo: "2026-12-07" };
    const input = { date: "2026-12-07", amount: 300_000, note: "", clientActionId: "TEST-1" };

    const first = await createHandover(7, { ...input, chosenFilialId: null }, range).catch((error: unknown) => error);
    const choice = handoverFailure(first, "x").choices?.find((item) => item.name === "TEST Toshkent 1");
    expect(choice?.id).toBe(1);
    const result = await createHandover(7, { ...input, chosenFilialId: choice?.id ?? null }, range);

    expect(post).toHaveBeenNthCalledWith(1, ENDPOINTS.chiefFilialHandovers(7), expect.objectContaining({ json: { date: "2026-12-07", amount: 300_000, client_action_id: "TEST-1" } }));
    expect(post).toHaveBeenNthCalledWith(
      2,
      ENDPOINTS.chiefFilialHandovers(7),
      expect.objectContaining({ json: { date: "2026-12-07", amount: 300_000, client_action_id: "TEST-1", filial_id: 1 } }),
    );
    expect(result.money?.closingDebt).toBe(0);
  });
});
