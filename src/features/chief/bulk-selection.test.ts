import { describe, expect, it } from "vitest";

import { mapLogistOrder } from "@/features/orders/types";
import { ApiError } from "@/lib/api-client";

import { BULK_REASSIGN_LIMIT, bulkReassignOrders, groupFailures, reassignOrders } from "./bulk-reassign";
import type { BulkReassignRequest, BulkReassignResponse } from "./bulk-reassign";
import { selectionActions } from "./selection-actions";
import { addedDistricts, isEmptyPlan, mapForeignOpenOrders, planFromServer, planZonePull } from "./zone-pull";

const order = (id: string, extra: Record<string, unknown> = {}) =>
  mapLogistOrder({ id, order_number: id, status: "shipping", courier_outcome: "none", ...extra });
const courier = (id: number, extra: Record<string, unknown> = {}) => ({ id, full_name: `K${id}`, ...extra });

describe("tanlanganlarga amal (egasi 2026-11-30)", () => {
  it("faqat yo'ldagi va yakunlanmagan zakaz; hammasida kuryer — «Almashtirish»", () => {
    const actions = selectionActions([
      order("a", { courier: courier(1) }),
      order("b", { courier: courier(2) }),
      order("c", { courier: courier(1), courier_outcome: "refused" }),
      order("d", { status: "delivered" }),
    ]);
    expect(actions.assignable.map((o) => o.id)).toEqual(["a", "b"]);
    expect(actions.takeable).toHaveLength(2);
    expect(actions.skipped).toBe(2);
    expect(actions.isReassign).toBe(true);
  });

  it("kuryersizi bor — «Kuryerga berish», olish faqat kuryerlilarga", () => {
    const actions = selectionActions([order("a"), order("b", { courier: courier(1) })]);
    expect(actions.isReassign).toBe(false);
    expect(actions.takeable.map((o) => o.id)).toEqual(["b"]);
  });
});

describe("ketma-ket berish", () => {
  it("xato qolganlarini to'xtatmaydi; tartib saqlanadi; ogohlantirish takrorsiz", async () => {
    const calls: Array<[string, number | null]> = [];
    const progress: number[] = [];
    const result = await reassignOrders(
      ["a", "b", "c", "d", "e"],
      7,
      async (id, courierId) => {
        calls.push([id, courierId]);
        if (id === "c") throw new ApiError("Kuryer nofaol", 409, undefined, "courier_inactive");
        return { warnings: id === "a" || id === "b" ? ["zone_mismatch"] : [] };
      },
      (done) => progress.push(done),
    );
    expect(result.succeeded).toEqual(["a", "b", "d", "e"]);
    expect(result.failed).toMatchObject([{ id: "c", code: "courier_inactive" }]);
    expect(result.warnings).toEqual(["zone_mismatch"]);
    expect(calls).toHaveLength(5);
    expect(progress.at(-1)).toBe(5);
  });

  it("bo'sh ro'yxat — so'rov yo'q", async () => {
    const result = await reassignOrders([], null, async () => {
      throw new Error("chaqirilmasin");
    });
    expect(result).toEqual({ succeeded: [], failed: [], warnings: [] });
  });

  it("sabablar guruhlanadi, ko'pi oldin", () => {
    expect(
      groupFailures([
        { id: "a", code: "courier_inactive", message: "x" },
        { id: "b", code: null, message: "Tarmoq xatosi" },
        { id: "c", code: "courier_inactive", message: "y" },
      ]),
    ).toEqual([
      { label: "Kuryer nofaol", count: 2 },
      { label: "Tarmoq xatosi", count: 1 },
    ]);
  });
});

describe("tuman boshqa zonaga o'tganda eski zakazlar", () => {
  it("faqat yangi qo'shilgan tumanlar", () => {
    expect(addedDistricts(["fargona/a", "fargona/b"], ["fargona/b", "fargona/uchkoprik", "fargona/uchkoprik"])).toEqual([
      "fargona/uchkoprik",
    ]);
    expect(addedDistricts([], ["x"])).toEqual(["x"]);
  });

  it("boshqa zona kuryeridagi ochiq zakaz o'tadi; zonadagi, kuryersiz, yashirin o'rin — yo'q", () => {
    const plan = planZonePull(
      [
        order("old1", { courier: courier(1) }),
        order("old2", { courier: courier(1) }),
        order("old3", { courier: courier(2) }),
        order("in-zone", { courier: courier(9) }),
        order("free"),
        order("virtual", { courier: courier(5, { is_virtual: true }) }),
        order("review", { courier: courier(1), courier_outcome: "refused" }),
        order("old1", { courier: courier(1) }),
      ],
      new Set([9]),
    );
    expect(plan.movableIds).toEqual(["old1", "old2", "old3"]);
    expect(plan.blockedCount).toBe(1);
    expect(plan.fromCouriers.map((row) => [row.id, row.count])).toEqual([
      [1, 2],
      [2, 1],
    ]);
  });

  it("server ro'yxati (147-javob B5) — reja o'zi, qo'shimcha so'rov yo'q", () => {
    const foreign = mapForeignOpenOrders({
      count: 5,
      blocked_count: 1,
      order_ids: ["a", "b", "a", "c", ""],
      from_couriers: [
        { id: 3, full_name: "Xayrulloxon", count: 1 },
        { id: 4, full_name: "Shahmardon", count: 2 },
        { full_name: "id siz", count: 9 },
      ],
    });
    expect(foreign).not.toBeNull();
    const plan = planFromServer(foreign!);
    expect(plan.movableIds).toEqual(["a", "b", "c"]);
    expect(plan.blockedCount).toBe(1);
    expect(plan.fromCouriers.map((row) => [row.id, row.fullName, row.count])).toEqual([
      [4, "Shahmardon", 2],
      [3, "Xayrulloxon", 1],
    ]);
    expect(isEmptyPlan(plan)).toBe(false);
  });

  it("eski server kalitni bermaydi — `null`; tuman qo'shilmagan — bo'sh reja", () => {
    expect(mapForeignOpenOrders(undefined)).toBeNull();
    const zero = mapForeignOpenOrders({ count: 0, blocked_count: 0, order_ids: [], from_couriers: [] });
    expect(isEmptyPlan(planFromServer(zero!))).toBe(true);
    // Faqat yakunlanganlar — o'tkazilmaydi, lekin oyna soni aytadi.
    expect(isEmptyPlan(planFromServer({ blockedCount: 2, orderIds: [], fromCouriers: [] }))).toBe(false);
  });
});

describe("bulk-reassign/ (147-javob B1)", () => {
  const ids = (n: number, prefix = "o") => Array.from({ length: n }, (_, index) => `${prefix}${index}`);
  let counter = 0;
  const newActionId = () => `act-${(counter += 1)}`;
  const ok = (request: BulkReassignRequest, extra: Partial<BulkReassignResponse> = {}): BulkReassignResponse => ({
    assigned: request.orderIds,
    failed: [],
    warnings: [],
    ...extra,
  });

  it("200 tadan bo'laklar, har bo'lakka o'z `client_action_id`, sabab va kuryer bir xil", async () => {
    counter = 0;
    const requests: BulkReassignRequest[] = [];
    const progress: number[] = [];
    const result = await bulkReassignOrders(
      ids(450),
      7,
      "zone_pull",
      {
        send: async (request) => {
          requests.push(request);
          return ok(request, { warnings: ["zone_mismatch"] });
        },
        newActionId,
      },
      (done) => progress.push(done),
    );
    expect(requests.map((request) => request.orderIds.length)).toEqual([BULK_REASSIGN_LIMIT, BULK_REASSIGN_LIMIT, 50]);
    expect(requests.map((request) => request.clientActionId)).toEqual(["act-1", "act-2", "act-3"]);
    expect(new Set(requests.map((request) => `${request.courierId}/${request.reason}`))).toEqual(new Set(["7/zone_pull"]));
    expect(result?.succeeded).toHaveLength(450);
    expect(result?.warnings).toEqual(["zone_mismatch"]);
    expect(progress).toEqual([200, 400, 450]);
  });

  it("`failed[].code` — sabab matni bilan; tartib so'ralgandek", async () => {
    const result = await bulkReassignOrders(["a", "b", "c", "d"], null, "bulk", {
      send: async () => ({
        assigned: ["d", "a"],
        failed: [
          { id: "c", code: "in_review" },
          { id: "b", code: "order_closed" },
        ],
        warnings: [],
      }),
      newActionId,
    });
    expect(result?.succeeded).toEqual(["a", "d"]);
    expect(result?.failed.map((row) => [row.id, row.code])).toEqual([
      ["b", "order_closed"],
      ["c", "in_review"],
    ]);
    expect(groupFailures(result!.failed).map((group) => group.label)).toEqual([
      "Zakaz yopilgan — endi yo'lda emas",
      "Kuryer yakunlagan («qaytaraman» yoki «yetkazdim»)",
    ]);
  });

  it("eski server: kodsiz 404 yoki 405 — `null` (eski tsikl), hech narsa yuborilmagan", async () => {
    for (const error of [new ApiError("Not found", 404, {}), new ApiError("Method not allowed", 405, {})]) {
      let calls = 0;
      const result = await bulkReassignOrders(ids(250), 7, "bulk", {
        send: async () => {
          calls += 1;
          throw error;
        },
        newActionId,
      });
      expect(result).toBeNull();
      expect(calls).toBe(1);
    }
  });

  it("kuryer xatosi butun so'rovga — keyingi bo'laklar yuborilmaydi, hammasi sabab bilan", async () => {
    let calls = 0;
    const result = await bulkReassignOrders(ids(300), 7, "bulk", {
      send: async () => {
        calls += 1;
        throw new ApiError("Kuryer faol emas", 400, { code: "courier_inactive" }, "courier_inactive");
      },
      newActionId,
    });
    expect(calls).toBe(1);
    expect(result?.succeeded).toEqual([]);
    expect(result?.failed).toHaveLength(300);
    expect(groupFailures(result!.failed)).toEqual([{ label: "Kuryer nofaol", count: 300 }]);
  });

  it("boshqa xato (tarmoq, 409) faqat o'z bo'lagiga tegadi", async () => {
    let calls = 0;
    const result = await bulkReassignOrders(ids(450), 7, "bulk", {
      send: async (request) => {
        calls += 1;
        if (calls === 2) throw new ApiError("Takror", 409, { code: "duplicate_action" }, "duplicate_action");
        return ok(request);
      },
      newActionId,
    });
    expect(calls).toBe(3);
    expect(result?.succeeded).toHaveLength(250);
    expect(result?.failed).toHaveLength(200);
    expect(result?.failed.every((row) => row.code === "duplicate_action")).toBe(true);
  });

  it("birinchi bo'lak o'tgach endpoint yo'qolsa — eski tsiklga qaytilmaydi", async () => {
    let calls = 0;
    const result = await bulkReassignOrders(ids(250), 7, "bulk", {
      send: async (request) => {
        calls += 1;
        if (calls === 2) throw new ApiError("Not found", 404, {});
        return ok(request);
      },
      newActionId,
    });
    expect(result?.succeeded).toHaveLength(200);
    expect(result?.failed).toHaveLength(50);
  });
});
