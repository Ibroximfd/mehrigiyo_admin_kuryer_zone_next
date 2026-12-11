import type { Dictionary } from "../matcher";

/** Moliya va Filiallar hisobotining yangi ko'rinishi: pul yo'li, hisob qatorlari, kunlar grafigi. */
export const MONEY_REDESIGN: Dictionary = {
  // ── Moliya ──────────────────────────────────────────────────────────────
  "Hozirgi qoldiq — tanlangan davrga bog'liq emas": "Текущий остаток — не зависит от выбранного периода",
  "Kuryerlardan olindi": "Принято от курьеров",
  "Filiallarga topshirildi": "Сдано в филиалы",
  davrda: "за период",
  "× {x} so'm": "× {x} сум",
  "filial alohida to'laydi": "филиал платит отдельно",
  "Har filialga hozir qancha topshirish kerak": "Сколько сейчас нужно сдать каждому филиалу",
  "Haqingiz — viloyatdagi manzillar soni × o'sha kungi viloyat narxi; filial uni alohida to'laydi.":
    "Вознаграждение — число адресов в области × цена области на тот день; филиал платит его отдельно.",
  "O'ngda — hozir qo'lidagi pul, chiziqda — yetkazgan zakazlari": "Справа — деньги на руках сейчас, полоса — доставленные заказы",
  "Bu davrda ishlamagan kuryerlar: {x}": "Курьеры без работы за этот период: {x}",
  "topshirdi {x}": "сдал {x}",

  // ── Filial hisoboti ─────────────────────────────────────────────────────
  "Logist bilan hisob": "Расчёт с логистом",
  "Hozir yopilmagan zakazlar": "Незакрытые заказы сейчас",
  "Sotuv: topshirish kerak va onlayn": "Продажи: нужно сдать и онлайн",
  Grafik: "График",
  Jadval: "Таблица",
};
