import type { Dictionary } from "../matcher";

/**
 * Javob 199 K1: bosh kuryer ochiq zakazni o'zi bekor qiladi (fayldan kelgan
 * yoki logistsiz filial zakazi). Javob 201: fayl importida kim hal qildi,
 * telefon taklifi, rad etilgan AI taklifi; tarixda bekor qilish va qaytish.
 */
export const ANSWER_199: Dictionary = {
  "Zakazni bekor qilish": "Отменить заказ",
  "Zakaz «Atkaz» bo'ladi va ochiq zakazlardan chiqadi.": "Заказ станет «Отказ» и уйдёт из открытых заказов.",
  "Zakaz kuryerda — kuryer mahsulotni sizga qaytaradi.": "Заказ у курьера — курьер вернёт товар вам.",
  "«Boshqa sabab» uchun nima bo'lganini yozing": "Для «Другой причины» опишите, что случилось",
  "Qisqacha yozing": "Коротко опишите",
  "{x} — zakaz bekor qilindi": "{x} — заказ отменён",
  "Zakazni bekor qilishda xatolik": "Ошибка при отмене заказа",
  "Zakaz yopilgan yoki kuryer «Yetkazdim» bosgan — endi bekor qilib bo'lmaydi":
    "Заказ закрыт или курьер нажал «Доставил» — отменить уже нельзя",
  "Bu filialda zakazni logist boshqaradi — bekor qilishni logist qiladi":
    "В этом филиале заказом управляет логист — отменяет логист",

  // ── 201 A: fayl importi ─────────────────────────────────────────────────
  "Logistlarning kunlik Excel formati — dastur o'qidi": "Ежедневный Excel логистов — прочитан программой",
  "Sklad nomi bo'yicha": "По названию на складе",
  "Dastur o'qidi": "Прочитано программой",
  "AI aniqladi": "Определил ИИ",
  "AI aniqladi: {x}": "Определил ИИ: {x}",
  "Ko'rib chiqing": "Проверьте",
  tuman: "район",
  viloyat: "область",
  mahsulot: "товар",
  "Qanday aniqlandi": "Как определено",
  Dastur: "Программа",
  AI: "ИИ",
  "AI taklif qildi, lekin narx mos emas": "ИИ предложил, но цена не совпадает",
  "AI taklif qildi, lekin qabul qilinmadi ({x})": "ИИ предложил, но не принято ({x})",
  Katalogda: "В каталоге",
  "Faylda to'g'ri raqam topildi": "В файле найден правильный номер",
  "Buyurtma soni: {n}": "Количество заказов: {n}",

  // ── 201 B: tarix va kim bekor qildi ─────────────────────────────────────
  "Kuryer atkaz qildi — sizga qaytdi": "Курьер оформил отказ — заказ вернулся к вам",
  "Bekor qildi": "Отменил(а)",
};
