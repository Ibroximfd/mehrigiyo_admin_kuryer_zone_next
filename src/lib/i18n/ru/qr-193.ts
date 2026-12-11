import type { Dictionary } from "../matcher";

/**
 * Javob 193 (hujjat 175 2-bosqich): eshikdagi QR tizimga o'zi tushadi —
 * qo'lda Click maydonidagi ogohlantirish va tasdiq, tizimdagi onlayn izohi.
 */
export const QR_193: Dictionary = {
  "+ tizimda {x}": "+ в системе {x}",
  "qo'lda + tizimda (QR, ilova)": "вручную + в системе (QR, приложение)",
  "tizimda (QR, ilova)": "в системе (QR, приложение)",
  "Tizimda shu kun QR orqali {x} so'm bor. Qo'lda Click faqat tizimdan o'tmagan to'lov uchun":
    "В системе за этот день по QR поступило {x} сум. Ручной Click — только для оплат, не прошедших через систему",
  "Summa tizimdagi QR ga teng yoki katta": "Сумма равна или больше суммы QR в системе",
  "Baribir saqlash": "Всё равно сохранить",
};
