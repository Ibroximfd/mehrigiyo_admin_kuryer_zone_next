"use client";

import { useChiefOrderLive } from "../use-chief-order-live";

/**
 * Panel karkasida bir marta: logist kuryer bergan zakaz (235-F §7) qaysi sahifa
 * ochiq bo'lsa ham ro'yxatlarda yangilanadi va qisqa xabar chiqadi. Hodisalar
 * chat soketidan keladi (ikkinchi ulanish yo'q).
 */
export function ChiefOrderLive() {
  useChiefOrderLive();
  return null;
}
