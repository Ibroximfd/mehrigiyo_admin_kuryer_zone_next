import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LIVE_REFRESH_MS, createQueryRefresher } from "./query-refresher";

describe("createQueryRefresher", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("bir kalitga ketma-ket hodisalar — bitta qayta so'rov; har kalit alohida", () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries").mockResolvedValue();
    const refresher = createQueryRefresher(client);
    refresher.schedule(["chief", "orders"]);
    refresher.schedule(["chief", "orders"]);
    refresher.schedule(["chief", "urgent"]);
    vi.advanceTimersByTime(LIVE_REFRESH_MS);
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["chief", "orders"] });
  });

  it("dispose — kutilayotganlar bekor", () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries").mockResolvedValue();
    const refresher = createQueryRefresher(client);
    refresher.schedule(["chief", "orders"]);
    refresher.dispose();
    vi.advanceTimersByTime(LIVE_REFRESH_MS);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
