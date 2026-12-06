import { describe, expect, it } from "vitest";

import { mapLogistOrder } from "@/features/orders/types";

import { groupSize, patchPlanRow, planFromPreview } from "./auto-plan";
import { mapAutoAssignPreview } from "./types";

function preview() {
  return mapAutoAssignPreview({
    rows: [
      { order_id: "a", zone: { id: 1, name: "Chilonzor" }, courier: { id: 5, full_name: "Aziz" }, reason: "ok", stop_id: 15, group_order_ids: ["a", "b"], warnings: [] },
      { order_id: "b", zone: { id: 1, name: "Chilonzor" }, courier: { id: 5, full_name: "Aziz" }, reason: "ok", stop_id: 15, group_order_ids: ["a", "b"] },
      { order_id: "c", zone: { id: 2, name: "Yunusobod" }, courier: { id: 6, full_name: "Vali" }, reason: "ok", warnings: ["same_client_open"] },
    ],
  });
}

const orders = ["a", "b", "c"].map((id) => mapLogistOrder({ id, status: "confirmed" }));

describe("avto-taqsimlash guruhlari (188 §3)", () => {
  it("preview: `stop_id`, `group_order_ids`, `warnings` o'qiladi; eski javobda bo'sh", () => {
    const [a, , c] = preview();
    expect(a).toMatchObject({ stopId: 15, groupOrderIds: ["a", "b"], warnings: [] });
    expect(c).toMatchObject({ stopId: null, groupOrderIds: [], warnings: ["same_client_open"] });
  });

  it("guruh hajmi — zakazning o'zi bilan; guruhsiz — 0", () => {
    const rows = planFromPreview(preview(), orders);
    expect(groupSize(rows[0]!)).toBe(2);
    expect(groupSize(rows[2]!)).toBe(0);
  });

  it("kuryer, zona va chiqarish guruhning hammasiga qo'llanadi, boshqasiga tegmaydi", () => {
    const rows = planFromPreview(preview(), orders);
    const moved = patchPlanRow(rows, "b", { courierId: 9 });
    expect(moved.map((row) => row.courierId)).toEqual([9, 9, 6]);
    const excluded = patchPlanRow(moved, "a", { excluded: true });
    expect(excluded.map((row) => row.excluded)).toEqual([true, true, false]);
    const single = patchPlanRow(excluded, "c", { zoneId: 3, courierId: null });
    expect(single.map((row) => row.zoneId)).toEqual([1, 1, 3]);
  });
});
