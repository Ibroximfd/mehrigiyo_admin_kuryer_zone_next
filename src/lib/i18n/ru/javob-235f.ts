import type { Dictionary } from "../matcher";

/**
 * Javob 235-F §7: logist kuryersiz zakazga kuryerni o'zi biriktirdi — bosh
 * kuryerga qisqa xabar. Tavsif («#100234 → Aziz · Logist: Nilufar · Sabab: …»)
 * bo'laklab tarjima qilinadi: «Logist», «Sabab» lug'atda bor, ism va raqam tegilmaydi.
 */
export const JAVOB_235F: Dictionary = {
  "Logist zakazga kuryer biriktirdi": "Логист назначил курьера на заказ",
};
