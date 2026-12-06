import { errorCode, errorMessage } from "@/lib/api-client";

/**
 * Birlashtirish xato kodlari (hujjat 188 §2.3–2.4) → matn. Xato bo'lsa server
 * hech bir zakazni ko'chirmaydi — matn shuni ham aytadi. `validation_error` —
 * server `detail` i (qaysi maydon xato).
 */
const STOP_HINTS: Readonly<Record<string, string>> = {
  stop_needs_two: "Birlashtirish uchun kamida ikkita zakaz kerak",
  different_address: "Zakazlar manzili har xil — avval manzilni tuzating, keyin birlashtiring",
  different_courier: "Zakazlar har xil kuryerda — qaysi kuryerga berishni tanlang",
  courier_not_in_orders: "Tanlangan kuryer bu zakazlarda yo'q — ro'yxatni yangilab, qayta tanlang",
  order_busy: "Zakazlardan biri band — kuryerning o'zgarish so'rovi yoki onlayn to'lov kutilmoqda",
  order_closed: "Zakazlardan biri yopilgan yoki kuryer natijasini bosgan — faqat ochiq zakazlar birlashadi",
  already_in_stop: "Zakazlardan biri boshqa birlashtirilgan manzilda — avval uni ajrating",
  order_not_found: "Zakaz topilmadi yoki endi sizda emas — ro'yxatni yangilang",
  courier_not_found: "Kuryer topilmadi",
  courier_not_yours: "Bu kuryer sizning jamoangizda emas",
  courier_inactive: "Kuryer faol emas",
  stop_not_found: "Birlashtirilgan manzil topilmadi — ro'yxatni yangilang",
  stop_closed: "Manzil yopilgan yoki zakaz yakunlangan — ajratib bo'lmaydi",
  endpoint_missing: "Birlashtirish serverda hali yo'q — backend kutilmoqda",
};

export function stopErrorMessage(error: unknown, fallback: string): string {
  const code = errorCode(error);
  return (code && Object.hasOwn(STOP_HINTS, code) ? STOP_HINTS[code] : null) ?? errorMessage(error, fallback);
}

/**
 * Ro'yxat eskirgan bo'lishi mumkin — xatodan keyin manzillar va zakazlar
 * qayta so'ralsinmi (kimdir zakazni boshqa joyga o'tkazgan, yopgan…).
 */
export function isStaleStopError(error: unknown): boolean {
  const code = errorCode(error);
  return (
    code === "order_closed" ||
    code === "already_in_stop" ||
    code === "order_not_found" ||
    code === "stop_not_found" ||
    code === "stop_closed" ||
    code === "courier_not_in_orders"
  );
}
