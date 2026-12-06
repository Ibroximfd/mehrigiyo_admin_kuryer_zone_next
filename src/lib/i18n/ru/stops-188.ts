import type { Dictionary } from "../matcher";

/**
 * Zakazlarni birlashtirib berish (hujjat 178 C, javob 188): «shu mijoz»
 * belgisi, berish oynasidagi tanlov, «Birlashtirish» oynasi, xato kodlari.
 */
export const STOPS_188: Dictionary = {
  // ── «Shu mijoz» belgisi va filtr ────────────────────────────────────────
  "Shu mijoz": "Этот клиент",
  "Shu mijozning yana {n} zakazi": "У клиента ещё {n} {n|заказ|заказа|заказов}",
  "Shu mijozga yana {n} ta zakaz bor": "У этого клиента ещё {n} {n|заказ|заказа|заказов}",
  "Shu mijozning boshqa ochiq zakazi bor": "У клиента есть другой открытый заказ",
  "Shu mijozning boshqa zakazi bor": "У клиента есть другой заказ",
  "Boshqa ochiq zakazi bor": "Есть другой открытый заказ",
  "Boshqa zakazi yo'q": "Других заказов нет",
  "Telefon va manzil bir xil": "Телефон и адрес совпадают",
  "Manzil bir xil, telefon boshqa": "Адрес совпадает, телефон другой",
  "Telefon bir xil, manzil boshqa": "Телефон совпадает, адрес другой",
  "boshqa birlashtirilgan manzilda": "в другом объединённом адресе",
  "avval manzilni tuzating": "сначала исправьте адрес",
  "Berildi, lekin birlashtirilmadi — «Birlashtirish» oynasida bitta manzil qiling":
    "Передано, но не объединено — сделайте один адрес в окне «Объединение»",
  "Bitta kuryerga birlashtirib berish — «Kuryerga berish» oynasida yoki «Birlashtirish» bo'limida.":
    "Объединить и передать одному курьеру — в окне «Передать курьеру» или в разделе «Объединение».",

  // ── Berish oynasi ───────────────────────────────────────────────────────
  "Zakaz birlashtirilgan manzilda — kuryer berilsa, manzildagi hamma zakaz shu kuryerga o'tadi.":
    "Заказ в объединённом адресе — при передаче курьеру все заказы адреса перейдут к нему.",
  "Qanday berasiz": "Как передать",
  "Birlashtirib berish": "Объединить и передать",
  "Hammasi tanlangan kuryerga, bitta manzil — kuryer bir marta boradi":
    "Все — выбранному курьеру, один адрес — курьер едет один раз",
  "Alohida berish": "Передать отдельно",
  "Faqat shu zakaz beriladi": "Передаётся только этот заказ",
  "Birlashtirish uchun avval manzilni tuzating — zakaz detalida «Manzilni tuzatish».":
    "Чтобы объединить, сначала исправьте адрес — «Исправить адрес» в карточке заказа.",
  "Birlashtirildi · kuryer bir marta boradi": "Объединено · курьер едет один раз",
  Birlashtirildi: "Объединено",
  "kuryer bir marta boradi": "курьер едет один раз",
  "Birlashtirilgan manzil": "Объединённый адрес",
  "{n} ta zakaz birga o'tdi": "вместе перешло заказов: {n}",
  "Zakazlarni birlashtirishda xatolik": "Ошибка при объединении заказов",

  // ── «Birlashtirish» oynasi ──────────────────────────────────────────────
  Birlashtirish: "Объединение",
  "Birlashtirib qo'yish": "Объединить",
  Birlashtirilgan: "Объединён",
  "Birlashtirilgan · {n} zakaz": "Объединён · {n} {n|заказ|заказа|заказов}",
  "Bir manzil · {n} zakaz": "Один адрес · {n} {n|заказ|заказа|заказов}",
  Takliflar: "Предложения",
  Birlashtirilganlar: "Объединённые",
  "Bir mijozning zakazlari bitta manzil bo'ladi — kuryer bir marta boradi. Pul va hisobot har zakazda alohida.":
    "Заказы одного клиента становятся одним адресом — курьер едет один раз. Деньги и отчёт — по каждому заказу отдельно.",
  "Bo'lim": "Раздел",
  "Hamma kun": "Все дни",
  "{n} ta zakaz birlashtirildi": "Объединено заказов: {n}",
  "Kuryer bir marta boradi": "Курьер едет один раз",
  "Birlashtirish sizga ochilmagan": "Объединение вам не открыто",
  "Birlashtirish serverda hali yo'q": "Объединения на сервере ещё нет",
  "Birlashtiradigan zakaz yo'q": "Нет заказов для объединения",
  "Bu kunda bir mijozning bir manzildagi ochiq zakazlari topilmadi.":
    "В этот день открытых заказов одного клиента по одному адресу не найдено.",
  "Bir mijozning bir manzildagi ochiq zakazlari topilmadi.": "Открытых заказов одного клиента по одному адресу не найдено.",
  "Bir mijoz, bir manzil": "Один клиент, один адрес",
  "Bir manzil, telefon boshqa": "Один адрес, телефон другой",
  "Turli kunlar": "Разные дни",
  "Zakazlar har xil kuryerda — qaysi kuryerda qolsin": "Заказы у разных курьеров — у кого оставить",
  "{x} — manzildan ajratildi": "{x} — отделён от адреса",
  "Bitta zakaz qoldi — manzil tarqatildi": "Остался один заказ — адрес расформирован",
  "Zakazni manzildan ajratishda xatolik": "Ошибка при отделении заказа от адреса",
  "Manzil holati": "Статус адреса",
  "Birlashtirilgan manzil yo'q": "Объединённых адресов нет",
  "Takliflardan yoki berish oynasidan birlashtirilganlar shu yerda ko'rinadi.":
    "Здесь видны адреса, объединённые из предложений или окна передачи.",
  "{n1} tasi yopildi, {n2} tasi qoldi": "закрыто {n1}, осталось {n2}",
  Ajratish: "Отделить",
  Ochiq: "Открыт",
  Tarqatilgan: "Расформирован",
  "Kuryersiz zakazlar ham shu kuryerga o'tadi": "Заказы без курьера тоже перейдут к этому курьеру",
  "Manzil kuryersiz bo'ladi — zakazlardan biriga kuryer berilsa, hammasi o'sha kuryerga o'tadi":
    "Адрес будет без курьера — если передать курьеру один из заказов, все перейдут к нему",

  // ── Xato kodlari (188 §2.3–2.4) ─────────────────────────────────────────
  "Birlashtirish uchun kamida ikkita zakaz kerak": "Для объединения нужно минимум два заказа",
  "Zakazlar manzili har xil — avval manzilni tuzating, keyin birlashtiring":
    "Адреса заказов разные — сначала исправьте адрес, потом объединяйте",
  "Zakazlar har xil kuryerda — qaysi kuryerga berishni tanlang": "Заказы у разных курьеров — выберите, кому передать",
  "Tanlangan kuryer bu zakazlarda yo'q — ro'yxatni yangilab, qayta tanlang":
    "Выбранного курьера нет в этих заказах — обновите список и выберите заново",
  "Zakazlardan biri band — kuryerning o'zgarish so'rovi yoki onlayn to'lov kutilmoqda":
    "Один из заказов занят — ожидается запрос курьера на изменение или онлайн-оплата",
  "Zakazlardan biri yopilgan yoki kuryer natijasini bosgan — faqat ochiq zakazlar birlashadi":
    "Один из заказов закрыт или курьер уже отметил результат — объединяются только открытые заказы",
  "Zakazlardan biri boshqa birlashtirilgan manzilda — avval uni ajrating":
    "Один из заказов в другом объединённом адресе — сначала отделите его",
  "Zakaz topilmadi yoki endi sizda emas — ro'yxatni yangilang": "Заказ не найден или уже не у вас — обновите список",
  "Kuryer faol emas": "Курьер неактивен",
  "Birlashtirilgan manzil topilmadi — ro'yxatni yangilang": "Объединённый адрес не найден — обновите список",
  "Manzil yopilgan yoki zakaz yakunlangan — ajratib bo'lmaydi": "Адрес закрыт или заказ завершён — отделить нельзя",
  "Birlashtirish serverda hali yo'q — backend kutilmoqda": "Объединения на сервере ещё нет — ждём бэкенд",
};
