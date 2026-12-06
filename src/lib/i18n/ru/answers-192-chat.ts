import type { Dictionary } from "../matcher";

/**
 * Backend javobi 192 (2026-12-05): `403` dopusk matnlari (§1.3, iboralar
 * logist saytidagi bilan bir xil) va chatdagi filial guruhlari (§2.3).
 */
export const ANSWERS_192_CHAT: Dictionary = {
  // ── §1.3: dopusk yo'q ──
  "Bu amal uchun dopusk yo'q — uni rahbaringiz beradi": "Нет доступа к этому действию — его выдаёт руководитель",
  "«{x}» dopuski yo'q — uni rahbaringiz beradi": "Нет доступа «{x}» — его выдаёт руководитель",
  "Zakazni yo'lga chiqarish": "Отправка заказа в путь",
  "Kuryerlarni boshqarish": "Управление курьерами",
  "Zonalarni boshqarish": "Управление зонами",
  "Kuryerdan naqd qabul qilish (kassa)": "Приём наличных от курьера (касса)",
  "Kuryer omborlarini ko'rish": "Просмотр складов курьеров",
  Analitika: "Аналитика",
  "Filialga pul topshirish": "Сдача денег филиалу",
  "Filial zakazlarini fayldan yuklash": "Загрузка заказов филиала из файла",

  // ── §2.3: logistlar filial bo'yicha ──
  Filialsiz: "Без филиала",
  "O'z filialingiz": "Ваш филиал",
};
