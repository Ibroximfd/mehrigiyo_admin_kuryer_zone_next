import type { Dictionary } from "../matcher";

/**
 * Hujjat 203 §7: kuryerdan kuryerga uzatish — bosh kuryer faqat ko'radi.
 * «Kuryer almashish» bo'limi, zakaz detalidagi belgi, tarix qatorlari va
 * yopilish sabablari (§3). Bor kalitlar («Tasdiqlandi», «faol emas»…) bu
 * yerda takrorlanmaydi — boshqa ekranlardagi tarjima o'zgarmasin.
 */
export const COURIER_TRANSFER_203: Dictionary = {
  // ── Bo'lim va menyu ─────────────────────────────────────────────────────
  "Kuryer almashish": "Смена курьера",
  "Kuryerlaringiz zakazni boshqa kuryerga berishni so'ragan — logist hal qiladi, siz kuzatasiz":
    "Ваши курьеры просят передать заказ другому курьеру — решает логист, вы наблюдаете",
  "Kutilayotgan so'rovlar: {n}": "Ожидающие запросы: {n}",
  "Kuryer qaytarib olgan": "Курьер отозвал",
  "Muddati tugagan": "Срок истёк",
  "Avtomatik yopilgan": "Закрытые автоматически",
  "Kimdan → kimga": "От кого → кому",
  "{n} ta so'rov": "{n} {n|запрос|запроса|запросов}",
  "Tasdiqlash va rad etish — logistda, bu yerda faqat kuzatasiz":
    "Подтверждает и отклоняет логист, здесь вы только наблюдаете",
  "Kuryer almashish so'rovlarini yuklashda xatolik": "Ошибка загрузки запросов на смену курьера",
  "Kuryer almashish sonini yuklashda xatolik": "Ошибка загрузки числа запросов на смену курьера",
  "Kuryer almashish sizga ochilmagan": "Смена курьера вам недоступна",
  "Bo'lim bosh kuryer akkauntida ochiladi.": "Раздел открывается в аккаунте главного курьера.",
  "Kuryer almashish backend'ni kutmoqda": "Смена курьера ждёт обновления бэкенда",
  "Server bu bo'limni chiqarishi bilan so'rovlar shu yerda ko'rinadi. Qolgan bo'limlar odatdagidek ishlaydi.":
    "Как только сервер выпустит этот раздел, запросы появятся здесь. Остальные разделы работают как обычно.",
  "Bu filtr bo'yicha so'rov yo'q": "По этому фильтру запросов нет",
  "Holat yoki kuryer filtrini o'zgartiring.": "Измените фильтр по статусу или курьеру.",
  "Ochiq so'rov yo'q": "Открытых запросов нет",
  "Kuryer ilovada «Boshqa kuryerga berish» ni bossa, so'rov shu yerda chiqadi. Tasdiqlash va rad etish — logistda.":
    "Когда курьер нажмёт в приложении «Передать другому курьеру», запрос появится здесь. Подтверждает и отклоняет логист.",

  // ── Holat va ortga sanoq ────────────────────────────────────────────────
  "Logist tasdig'i kutilmoqda": "Ожидает подтверждения логиста",
  "Rad etildi": "Отклонён",
  "Kuryer qaytarib oldi": "Курьер отозвал запрос",
  "Muddati tugadi": "Срок истёк",
  "Avtomatik yopildi": "Закрыт автоматически",
  "{n} daq qoldi": "осталось {n} мин",
  "Muddati tugadi — server yopmoqda": "Срок истёк — сервер закрывает запрос",

  // ── Zakaz detalidagi belgi va ro'yxat qatori ────────────────────────────
  "Kuryer almashish so'raldi": "Запрошена смена курьера",
  "Kuryer almashish so'rovi": "Запрос на смену курьера",
  "Logist tasdig'i kutilmoqda — tasdiqlash va rad etish logistda":
    "Ожидает подтверждения логиста — подтверждает и отклоняет логист",

  // ── Yopilish sabablari (§3) ─────────────────────────────────────────────
  "Kuryer zakazni o'zi yetkazdi": "Курьер сам доставил заказ",
  "Zakaz atkaz bo'ldi": "Заказ ушёл в отказ",
  "Zakaz yopildi": "Заказ закрыт",
  "Zakaz boshqa kuryerga berildi": "Заказ передан другому курьеру",
  "Zakaz birlashgan manzilga qo'shildi": "Заказ добавлен в объединённый адрес",
  "Onlayn to'lov boshlandi": "Началась онлайн-оплата",
  "Zakaz o'chirildi": "Заказ удалён",
  "smenadan chiqdi": "закрыл(а) смену",
  "Qabul qiluvchi kuryer smenadan chiqdi": "Принимающий курьер закрыл смену",
  "Qabul qiluvchi kuryer faol emas": "Принимающий курьер неактивен",
  "boshqa jamoada": "в другой команде",
  "Qabul qiluvchi kuryer boshqa jamoada": "Принимающий курьер в другой команде",
  "So'ragan kuryer faol emas": "Запросивший курьер неактивен",
  "boshqa jamoaga o'tdi": "перешёл(ла) в другую команду",
  "So'ragan kuryer boshqa jamoaga o'tdi": "Запросивший курьер перешёл в другую команду",
  "So'rov yopildi": "Запрос закрыт",

  // ── Zakaz tarixi (§7.2) ─────────────────────────────────────────────────
  "Logist kuryer almashishni tasdiqladi": "Логист подтвердил смену курьера",
  "Logist kuryer almashishni rad etdi": "Логист отклонил смену курьера",
  "Kuryer so'rovni qaytarib oldi": "Курьер отозвал запрос",
  "Kuryer almashish so'rovi muddati tugadi": "Срок запроса на смену курьера истёк",
  "Kuryer almashish so'rovi yopildi": "Запрос на смену курьера закрыт",
  "Kuryer almashdi — logist so'rovni tasdiqladi": "Курьер сменён — логист подтвердил запрос",

  // ── Javob 205 C2: natijani kim so'ragani («So'radi: Sotuvchi · <ism>») ───
  "So'radi": "Запросил",
  Sotuvchi: "Продавец",

  // ── Hujjat 226: kuryer o'zi beradi, logist tasdig'isiz ───────────────────
  "Kuryerlaringiz zakazni bir-biriga o'zi beradi — siz kuzatasiz":
    "Ваши курьеры сами передают заказы друг другу — вы наблюдаете",
  "Kuryerlar zakazni o'zi beradi — bu yerda faqat kuzatasiz": "Курьеры передают заказы сами — здесь вы только наблюдаете",
  "Hali uzatish yo'q": "Передач пока нет",
  "Kuryer ilovada zakazni «Boshqa kuryerga berish» bilan bersa, shu yerda chiqadi.":
    "Когда курьер передаст заказ в приложении через «Передать другому курьеру», это появится здесь.",
  Uzatildi: "Передан",
  Uzatilgan: "Переданные",
  "Kuryer o'zi berdi": "Курьер передал сам",
  "Kuryer zakazni boshqa kuryerga berdi": "Курьер передал заказ другому курьеру",
};
