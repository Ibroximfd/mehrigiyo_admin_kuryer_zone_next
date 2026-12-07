import type { Dictionary } from "../matcher";

/**
 * Ko'p logistika (hujjat 206): Filiallar hisobotidagi har logistika pul zanjiri,
 * «Topshirdim» da logistika tanlovi (`filial_required`), fayldan yuklashda
 * logistika, sotuv jadvalidagi skidka/Click logistika bilan va «Oldim» takrori.
 * Atamalar logist Kassasi bilan bir xil: zanjir — «цепочка», «Oldim» — «Взял».
 */
export const MULTI_LOGISTICS_206: Dictionary = {
  // ── Filiallar hisoboti: pul zanjirlari ──────────────────────────────────
  "Logistikalar bo'yicha pul": "Деньги по логистикам",
  "Har logistika bilan alohida pul zanjiri — o'sha logist Kassasidagi qatoringiz bilan bir xil. Pulni o'sha logistga topshirasiz, «Oldim»ni logist yozadi.":
    "С каждой логистикой — отдельная денежная цепочка, совпадает с вашей строкой в кассе её логиста. Деньги сдаёте этому логисту, «Взял» отмечает логист.",
  "Logistikalar bilan pul zanjiri yo'q": "Денежных цепочек с логистиками нет",
  "Bu davrda hech bir logistika zakazini yetkazmagansiz yoki zanjir hali boshlanmagan.":
    "За этот период вы не доставляли заказы ни одной логистики, или цепочка ещё не начата.",
  "Zanjir {x} dan (eski qarz hisobga olinmaydi)": "Цепочка с {x} (старый долг не учитывается)",
  "Kesim: oldingi umumiy qarz {x} o'tdi": "Переход: перенесён прежний общий долг {x}",
  "Bu filial puli logist Kassasi orqali — pul zanjiri Filiallar sahifasida.":
    "Деньги этого филиала — через кассу логиста, денежная цепочка — на странице «Филиалы».",

  // ── «Topshirdim»: logistika tanlovi ─────────────────────────────────────
  "Qaysi logistikaga topshirdingiz?": "Какой логистике вы сдали?",
  "Qarzingiz bir nechta logistikada — pul faqat tanlangan logistika qarzidan ayiriladi.":
    "Ваш долг в нескольких логистиках — деньги вычитаются только из долга выбранной логистики.",
  "Qarz bir nechta logistikada — sahifani yangilab qayta urinib ko'ring":
    "Долг в нескольких логистиках — обновите страницу и попробуйте снова",

  // ── Fayldan yuklash ─────────────────────────────────────────────────────
  "Bu filial logistikasida faol logist yo'q — zakazlar hech qaysi logist doskasiga tushmaydi. Logist biriktirilgach qayta yuklang.":
    "В логистике этого филиала нет активного логиста — заказы не попадут ни на одну доску логиста. Загрузите снова после назначения логиста.",

  // ── Sotuv jadvali: skidka/Click logistika bilan, «Oldim» takrori ────────
  "Kuryer bu kuni bir nechta logistika zakazini yetkazgan — logistikani tanlang":
    "Курьер в этот день доставлял заказы нескольких логистик — выберите логистику",
  "Avval logistikani tanlang": "Сначала выберите логистику",
  "Logistikani tanlang": "Выберите логистику",
  "Bu yozuv avval yozilgan edi — takror yozilmadi": "Эта запись уже была сделана — повторно не записана",
};
