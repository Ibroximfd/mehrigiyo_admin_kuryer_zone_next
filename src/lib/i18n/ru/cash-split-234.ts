import type { Dictionary } from "../matcher";

/**
 * Kuryer puli har filialda alohida (javob 234-A): filial tanlangan sotuv jadvalida pul shu
 * filialniki, «Oldim»da filial tanlovi. Atamalar sotuv jadvalidagi bilan bir xil:
 * «Oldim» — «Получил», kuryer xizmati — «курьерская услуга».
 */
export const CASH_SPLIT_234: Dictionary = {
  "sotuv, sovg'a, onlayn pul, karta, skidka, kuryer xizmati, pul topshirig'i, qarz va «Oldim», manzillar. Xizmat, skidka, Click va «Oldim» shu filialga yoziladi.":
    "продажи, подарки, онлайн-оплата, карта, скидка, курьерская услуга, сдача денег, долг и «Получил», адреса. Услуга, скидка, Click и «Получил» записываются на этот филиал.",
  "sklad qoldig'i (berilgan, qolgan). Mol berish — «Hammasi» ko'rinishida.": "остаток на складе (выдано, осталось). Выдача товара — в режиме «Все».",
  "Pul faqat shu logistika qarzidan ayriladi": "Деньги вычитаются только из долга этой логистики",
  // «Oldim»dan beri filial tanlanganda (234-A §3.3).
  "Sotilgan, Sovg'a va pul — har kuryerning shu filialdagi oxirgi «Oldim»idan hozirgacha, kunlar kesib o'tiladi. Click, skidka va xizmat maydonlari bugungi yozuvni o'zgartiradi. Bitta kunning o'zi — «Faqat bugun».":
    "Продано, Подарок и деньги — у каждого курьера с последнего «Получил» в этом филиале до сейчас, через все дни. Поля Click, скидки и услуги меняют сегодняшнюю запись. Только один день — «Только сегодня».",
  "Sotilgan va Sovg'a — har kuryerning oxirgi «Oldim»idan hozirgacha, kunlar kesib o'tiladi. Pul bu filialga bo'linmagan: «umumiy» deb yozilgani hamma filial uchun birga. Bitta kunning o'zi — «Faqat bugun».":
    "Продано и Подарок — у каждого курьера с последнего «Получил» до сейчас, через все дни. Деньги по этому филиалу не делятся: отмеченное «общее» — общее для всех филиалов. Только один день — «Только сегодня».",
};
