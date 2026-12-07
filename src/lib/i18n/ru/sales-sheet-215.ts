import type { Dictionary } from "../matcher";

/**
 * Hujjat 215: «Sotuv jadvali» — har kuryerning oxirgi «Oldim»idan hozirgacha
 * yig'indisi (sukut), «Faqat bugun» — avvalgi kunlik jadval. «Oldim» — «Получил»
 * (`cash-sheet.ts` bilan bir xil).
 */
export const SALES_SHEET_215: Dictionary = {
  "«Oldim»dan beri": "С последнего «Получил»",
  "«Oldim»dan beri: {x}": "С последнего «Получил»: {x}",
  "{x} dagi «Oldim»dan beri": "С «Получил» {x}",
  "Hali «Oldim» yo'q": "«Получил» ещё не было",
  "Oldingi qarz: {x}": "Прежний долг: {x}",
  "Ortiqcha berilgan: {x}": "Сдано больше: {x}",
  "Faqat bugun": "Только сегодня",
  "Sotilgan, Sovg'a va pul — har kuryerning oxirgi «Oldim»idan hozirgacha, kunlar kesib o'tiladi. Berilgan, Qolgan va Berish kerak — bugungi. Click, skidka va xizmat maydonlari bugungi yozuvni o'zgartiradi. Bitta kunning o'zi — «Faqat bugun».":
    "Продано, Подарок и деньги — у каждого курьера с последнего «Получил» до сейчас, через все дни. Выдано, Осталось и Нужно выдать — за сегодня. Поля Click, скидки и услуги меняют сегодняшнюю запись. Только один день — «Только сегодня».",
};
