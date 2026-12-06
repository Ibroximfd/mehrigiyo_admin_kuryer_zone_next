import { describe, expect, it } from "vitest";

import { cancelActorLabel } from "@/features/orders/cancel-reasons";
import { mapLogistOrder } from "@/features/orders/types";

import { historyLabel, historyTone, mapChiefOrderDetail } from "./types";

/** Javob 201 B: kim bekor qildi (`by_name`/`by_kind`) va tarixdagi yangi hodisalar. */

describe("201 B1 — kim bekor qildi", () => {
  it("`by_name`/`by_kind` ustun, eski shakl — avvalgidek", () => {
    const fresh = mapLogistOrder({
      id: "a",
      status: "cancelled",
      cancel: { reason: "other", note: "x", by: "", by_name: "V2 Bosh kuryer", by_kind: "chief_courier" },
    });
    expect(fresh.cancel?.by).toBe("V2 Bosh kuryer");
    expect(fresh.cancel?.byType).toBe("chief_courier");
    expect(cancelActorLabel(fresh.cancel?.byType)).toBe("Bosh kuryer");

    const old = mapLogistOrder({ id: "b", status: "cancelled", cancel: { reason: "other", by: { name: "Logist A", type: "Logist" } } });
    expect(old.cancel?.by).toBe("Logist A");
    expect(old.cancel?.byType).toBe("logist");

    const listCopy = mapLogistOrder({ id: "c", status: "cancelled", cancel: { reason: "other", by: "" } });
    expect(listCopy.cancel?.by).toBeNull();
    expect(cancelActorLabel(listCopy.cancel?.byType)).toBe("");
    expect(cancelActorLabel("robot")).toBe("");
  });
});

describe("201 B2 — tarix", () => {
  const detail = mapChiefOrderDetail({
    order: { id: "a", status: "cancelled" },
    history: [
      { action: "cancelled", actor: { full_name: "V2 Bosh kuryer" }, payload: { cancel_reason: "other", cancel_note: "TEST izoh" } },
      { action: "returned_to_chief", actor: "Alato - avto", payload: { note: "mijoz uyda yo'q" } },
      { action: "chief_assigned", actor: null },
    ],
  });

  it("sabab va izoh payload'dan, yorliq va rang", () => {
    const [cancelled, returned, assigned] = detail.history;
    expect(cancelled).toMatchObject({ action: "cancelled", actor: "V2 Bosh kuryer", reason: "other", note: "TEST izoh" });
    expect(returned).toMatchObject({ action: "returned_to_chief", actor: "Alato - avto", reason: null, note: "mijoz uyda yo'q" });
    expect(assigned).toMatchObject({ reason: null, note: null });
    expect(historyLabel("cancelled")).toBe("Bekor qilindi");
    expect(historyLabel("order.returned_to_chief")).toBe("Kuryer atkaz qildi — sizga qaytdi");
    expect(historyTone("cancelled")).toBe("danger");
    expect(historyTone("returned_to_chief")).toBe("warn");
    expect(historyTone("chief_assigned")).toBe("brand");
  });
});
