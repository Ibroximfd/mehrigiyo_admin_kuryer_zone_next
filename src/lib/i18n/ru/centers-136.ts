import type { Dictionary } from "../matcher";

/**
 * 136-javob «Markazlar, bitta logistika»: «Markaz» filtri (sotgan call-markaz) va
 * Sotuv jadvalidagi filial filtri (egasi, 2026-12-11) — tugmalar, «umumiy» izohi.
 */
export const CENTERS_136: Dictionary = {
  Markaz: "Центр",
  "Hamma markaz": "Все центры",
  "{x} ta markaz": "Центров: {x}",
  "Filiallar ro'yxatini yuklab bo'lmadi": "Не удалось загрузить список филиалов",
  "Filial bo'yicha:": "По филиалу:",
  "Umumiy (filialga bo'linmaydi):": "Общее (не делится по филиалам):",
  "sotuv, sovg'a, naqd va onlayn pul, skidka, manzillar.": "продажи, подарки, наличные и онлайн-деньги, скидки, адреса.",
  "kuryer xizmati, pul topshirig'i va qarz — ular hamma filial uchun birga. Mol berish, pul yozish va «Oldim» — «Hammasi» ko'rinishida.":
    "оплата курьера, сдача денег и долг — они общие для всех филиалов. Выдача товара, запись денег и «Получил» — в режиме «Все».",
  "Bu filial bo'yicha harakati yo'q kuryerlar ko'rsatilmadi: {x} ta": "Скрыты курьеры без движения по этому филиалу: {x}",
  "— hamma filial uchun birga, filialga bo'linmaydi": "— общее для всех филиалов, по филиалам не делится",
  "Bu davrda shu filialda sotuv yo'q": "За этот период в филиале нет продаж",
  "Tanlangan filialning yetkazilgan zakazi yo'q. Boshqa kunni yoki boshqa filialni tanlang.":
    "У выбранного филиала нет доставленных заказов. Выберите другой день или другой филиал.",
  "Hamma filialni ko'rish": "Показать все филиалы",
  "Markazlar ro'yxatini yuklashda xatolik": "Ошибка загрузки списка центров",
  umumiy: "общее",
};
