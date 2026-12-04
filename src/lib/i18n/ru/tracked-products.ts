import type { Dictionary } from "../matcher";

/**
 * Nazoratdagi mahsulotlar katalogi — bosh kuryer ekranlaridagi yagona mahsulot to'plami
 * (egasi, 2026-12-04): katalog xatosi va katalogdan qo'shilgan ustunga berish.
 */
export const TRACKED_PRODUCTS: Dictionary = {
  "Mahsulotlar katalogini yuklashda xatolik": "Ошибка загрузки каталога товаров",
  "Qizil maydondagi mahsulot skladda topilmadi — birligi noma'lum, bosh logistga ayting":
    "Товар в красном поле не найден на складе — единица неизвестна, сообщите старшему логисту",
};
