import { asOptionalInt } from "@/lib/parse";
import { useAuthStore } from "@/stores/auth-store";

import type { ChatSelf } from "./types";

/**
 * Joriy sessiyadagi «men» — `is_mine` kelmagan xabar uchun zaxira (192 §2.4).
 * Login javobidagi `operator.id` — o'rin id si, `chief/me.seat.id` bilan bir
 * xil. `seat.user_id` sessiyada yo'q (`ChiefMe` uni hali o'qimaydi) — `null`.
 */
export function currentChatSelf(): ChatSelf {
  const seatId = asOptionalInt(useAuthStore.getState().user?.id);
  return { seatId: seatId !== null && seatId > 0 ? seatId : null, userId: null };
}
