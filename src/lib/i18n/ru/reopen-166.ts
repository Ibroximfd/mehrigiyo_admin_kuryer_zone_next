import type { Dictionary } from "../matcher";

/**
 * Bosh kuryer yopilgan zakazni «Yo'lda»ga qaytaradi va hisobot kunini
 * o'zgartiradi (hujjat 164, javob 166).
 */
export const REOPEN_166: Dictionary = {
  // ── Sabablar ──
  "Xato bosilgan": "Нажато по ошибке",
  "Kuryer biriktirilmagan edi": "Курьер не был назначен",
  "Mijoz boshqa kunga ko'chirdi": "Клиент перенёс на другой день",
  // ── Qulf va xato sabablari ──
  "Bu kun uchun pul topshirilgani tasdiqlangan («Oldim»)": "Сдача денег за этот день подтверждена («Взял»)",
  "Hisobot kuni 7 kundan eski": "Дата отчёта старше 7 дней",
  "Zakaz yopilmagan — «Yetkazildi», «Atkaz» yoki «Jarayonda» emas":
    "Заказ не закрыт — не «Доставлен», не «Отказ» и не «В процессе»",
  "Zakaz transfer javobini kutmoqda": "Заказ ждёт ответа по трансферу",
  "Zakaz boshqa bosh kuryerniki": "Заказ принадлежит другому старшему курьеру",
  "Zakaz topilmadi yoki endi sizda emas": "Заказ не найден или уже не у вас",
  "Hozir o'zgartirib bo'lmaydi": "Сейчас изменить нельзя",
  "Bu amal serverda hali yo'q — backend kutilmoqda": "Этого действия на сервере ещё нет — ждём бэкенд",
  "Yo'lga qaytarib bo'lmadi": "Не удалось вернуть в путь",
  "Yo'lga qaytarib bo'lmaydi": "Нельзя вернуть в путь",
  // ── Zakaz paneli ──
  "Yo'lga qaytarish": "Вернуть в путь",
  "Xato bosilgan bo'lsa — zakaz o'sha kuryerda «Yo'lda»ga qaytadi va hisobotdan chiqadi":
    "Если нажато по ошибке — заказ вернётся «В путь» у того же курьера и выйдет из отчёта",
  // ── Qaytarish oynasi ──
  "Yo'lga qaytarishda xatolik": "Ошибка возврата в путь",
  "Ixtiyoriy — tarixga yoziladi, logist ko'radi": "Необязательно — запишется в историю, увидит логист",
  "{x} — «Yo'lda»ga qaytarildi": "{x} — возвращён «В путь»",
  "Hisobotdan chiqdi": "Вышел из отчёта",
  "Zakaz «Yo'lda»ga qaytadi va hisobotdan chiqadi: sotuv, sklad va kuryer puli qayta hisoblanadi.":
    "Заказ вернётся «В путь» и выйдет из отчёта: продажи, склад и деньги курьера пересчитаются.",
  "Kuryerda qoladi: ": "Остаётся у курьера: ",
  "Zakaz kuryersiz — o'zingizda qoladi.": "Заказ без курьера — остаётся у вас.",
  // ── Belgilanganlarni qaytarish ──
  "{x} ta zakaz «Yo'lda»ga qaytarildi": "Возвращено «В путь»: {x}",
  "Yo'lga qaytarish · {x} ta zakaz": "Вернуть в путь · заказов: {x}",
  "Zakazlar o'z kuryerlarida qoladi.": "Заказы остаются у своих курьеров.",
  "Zakazlar «Yo'lda»ga qaytadi va hisobotdan chiqadi: sotuv, sklad va kuryer puli qayta hisoblanadi.":
    "Заказы вернутся «В путь» и выйдут из отчёта: продажи, склад и деньги курьеров пересчитаются.",
  "Qaytarilmoqda… {x}/{x2}": "Возвращаем… {x}/{x2}",
  "Yo'lga qaytarish ({x})": "Вернуть в путь ({x})",
  "{x} ta zakaz yuborilmaydi:": "Не будут отправлены: {x}",
  Natija: "Результат",
  "Qaytarilmagan zakazlar va sababi.": "Невозвращённые заказы и причина.",
  "{x} tasi qaytarilmadi:": "Не возвращено: {x}",
  "Yopilgan va qaytarib bo'lmaydigan zakazga amal tegmaydi":
    "Действие не затрагивает закрытые заказы, которые нельзя вернуть",
  // ── Hisobot kuni ──
  "Hisobot kuni": "Дата отчёта",
  "{x} — hisobot kuni o'zgardi": "{x} — дата отчёта изменена",
  "Sotuv, sklad va kuryer puli shu kunga ko'chdi": "Продажи, склад и деньги курьера перенесены на этот день",
  "Hisobot kunini o'zgartirishda xatolik": "Ошибка изменения даты отчёта",
  "· sotuv, sklad va kuryer puli tanlangan kunga ko'chadi.": "· продажи, склад и деньги курьера перейдут на выбранный день.",
  Hozirgi: "Текущий",
  "Pul tasdiqlangan («Oldim») kunga o'tkazib bo'lmaydi": "Нельзя перенести на день с подтверждёнными деньгами («Взял»)",
  "Ixtiyoriy — tarixga yoziladi": "Необязательно — запишется в историю",
  "Ruxsat etilgan kunlardan birini tanlang": "Выберите один из разрешённых дней",
  "Boshqa kunni tanlang": "Выберите другой день",
  "Izoh {x} belgidan oshmasin": "Комментарий — не более {x} символов",
  // ── Tarix ──
  "Holat o'zgardi": "Статус изменён",
  "Bosh kuryer yo'lga qaytardi": "Старший курьер вернул в путь",
  "Hisobot kuni o'zgartirildi": "Дата отчёта изменена",
};
