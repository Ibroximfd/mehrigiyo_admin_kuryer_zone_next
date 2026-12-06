import type { Dictionary } from "../matcher";

/**
 * Kuryer aralash to'lovi — naqd + karta (hujjat 175, javob 176 1-bosqich):
 * sotuv jadvalidagi «Karta» ustuni, zakazdagi «Olindi» qatori.
 */
export const CARD_176: Dictionary = {
  // ── Sotuv jadvali ──
  "kuryer belgilagan": "отметил курьер",
  "bosh kuryer kartasiga": "на карту главного курьера",
  " — kuryer eshikda belgilagan kartaga o'tkazma; pul bosh kuryer kartasiga tushadi, kuryer qarziga kirmaydi":
    " — перевод на карту, отмеченный курьером у двери; деньги поступают на карту главного курьера и не входят в долг курьера",
  " = umumiy summa − Click − karta − skidka − kuryer xizmati + o'tgan qarz":
    " = общая сумма − Click − карта − скидка − услуга курьера + прошлый долг",
  " = umumiy summa − Click − karta − skidka − kuryer xizmati + o'tgan qarz; davrdagi ayrim kunlar xizmati ayirilmagan":
    " = общая сумма − Click − карта − скидка − услуга курьера + прошлый долг; за некоторые дни периода услуга не вычтена",
  " = umumiy summa − Click − karta − skidka + o'tgan qarz": " = общая сумма − Click − карта − скидка + прошлый долг",
  "karta {x}": "карта {x}",

  // ── Zakaz: kuryer qanday olgan ──
  "Click/Payme": "Click/Payme",
  "Aralash to'lov": "Смешанная оплата",
};
