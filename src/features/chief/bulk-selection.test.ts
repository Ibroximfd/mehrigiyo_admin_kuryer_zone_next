import { describe, expect, it } from "vitest";

import { mapLogistOrder } from "@/features/orders/types";
import { ApiError } from "@/lib/api-client";

import { groupFailures, reassignOrders } from "./bulk-reassign";
import { selectionActions } from "./selection-actions";
import { addedDistricts, planZonePull } from "./zone-pull";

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
    expect(plan.movable.map((o) => o.id)).toEqual(["old1", "old2", "old3"]);
    expect(plan.blocked.map((o) => o.id)).toEqual(["review"]);
    expect(plan.fromCouriers.map((row) => [row.courier.id, row.count])).toEqual([
      [1, 2],
      [2, 1],
    ]);
  });
});
