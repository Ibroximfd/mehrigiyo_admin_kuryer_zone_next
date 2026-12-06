import type { Dictionary } from "../matcher";

/**
 * Logistlar bilan chat (hujjat 179 §F.2, backend javobi 185): menyu, ro'yxat,
 * xona, yozish maydoni, zakaz kartasi, raqam bo'yicha qidiruv, xatolar.
 * Iboralar logist saytidagi chat tarjimasi bilan bir xil.
 */
export const CHAT_185: Dictionary = {
  // ── Menyu va ro'yxat ──
  "O'qilmagan xabarlar: {n}": "Непрочитанные сообщения: {n}",
  "Ro'yxatni yangilash": "Обновить список",
  "Logist yoki filial": "Логист или филиал",
  "Internet yo'q — xabarlar ulanish tiklangach keladi": "Нет интернета — сообщения придут после восстановления связи",
  Logistlar: "Логисты",
  "Logistlar ro'yxatini yuklab bo'lmadi": "Не удалось загрузить список логистов",
  "Faol logist yo'q": "Нет активных логистов",
  "Logistlar faollashtirilgach, ular shu ro'yxatda chiqadi.": "Когда логисты будут активированы, они появятся в этом списке.",
  "Logist topilmadi": "Логист не найден",
  "Ism yoki filial nomini boshqacha yozib ko'ring.": "Попробуйте написать имя или филиал по-другому.",
  "Hali yozishma yo'q": "Переписки пока нет",
  Qadalgan: "Закреплён",
  "Ovozi o'chirilgan": "Без звука",
  "Chatni ochib bo'lmadi": "Не удалось открыть чат",
  "Chat backend'ni kutmoqda": "Чат ждёт обновления сервера",
  "Server yangilangach logistlar bilan yozishma shu yerda bo'ladi.":
    "После обновления сервера здесь будет переписка с логистами.",
  "Chatni yuklab bo'lmadi": "Не удалось загрузить чат",
  "Logistni tanlang": "Выберите логиста",
  "Zakaz bo'yicha savol bo'lsa, zakaz oynasidagi «Logistga yozish» tugmasi zakaz kartasini xabarga biriktiradi.":
    "Если вопрос по заказу, кнопка «Написать логисту» в окне заказа прикрепит карточку заказа к сообщению.",

  // ── Xona ──
  "Xabarlarni yangilash": "Обновить сообщения",
  "Chat bu serverda hali ishga tushmagan": "Чат на этом сервере ещё не запущен",
  "Xabarlarni yuklashda xatolik": "Ошибка загрузки сообщений",
  "Eskiroq xabarlar": "Более ранние сообщения",
  "Hali xabar yo'q — birinchi bo'lib yozing.": "Сообщений пока нет — напишите первым.",
  "Xabar o'chirilsinmi?": "Удалить сообщение?",
  "Xabar suhbatdan yo'qolmaydi — o'rnida «xabar o'chirildi» yozuvi qoladi.":
    "Сообщение не исчезнет из переписки — на его месте останется надпись «сообщение удалено».",
  "Xabarga zakaz kartasi biriktiriladi:": "К сообщению будет прикреплена карточка заказа:",
  "Zakaz kartasi biriktirilmaydi": "Карточка заказа не будет прикреплена",
  "Kartasiz yozish": "Написать без карточки",
  "Kartani biriktirish": "Прикрепить карточку",
  "Xabar eskiroq — «Eskiroq xabarlar» ni bosing": "Сообщение раньше — нажмите «Более ранние сообщения»",
  "Xabar topilmadi": "Сообщение не найдено",

  // ── Xabar ──
  "Bu xabar o'chirildi": "Это сообщение удалено",
  "Xabar o'chirildi": "Сообщение удалено",
  "Tizim xabari": "Системное сообщение",
  "o'zgartirilgan": "изменено",
  "O'qildi": "Прочитано",
  Yuborildi: "Отправлено",
  Yuborilmoqda: "Отправляется",
  "Asl xabarga o'tish": "Перейти к исходному сообщению",
  "Bu zakaz sizda ko'rinmaydi": "Этот заказ вам не виден",
  "{x} — zakazni ochish": "{x} — открыть заказ",
  "Zakazni ochish": "Открыть заказ",
  "Rasmni ochish": "Открыть изображение",
  Yuborilmadi: "Не отправлено",
  "Qayta yuborish": "Отправить повторно",
  "Xabar amallari": "Действия с сообщением",
  "Javob berish": "Ответить",
  Tahrirlash: "Редактировать",
  "Nusxa olindi": "Скопировано",
  "Nusxalab bo'lmadi": "Не удалось скопировать",
  "Yo'naltirish": "Переслать",
  "Ovozli xabar": "Голосовое сообщение",
  Xabar: "Сообщение",
  Rasm: "Изображение",
  Video: "Видео",
  Fayl: "Файл",
  Rahbar: "Руководитель",

  // ── Yozish maydoni ──
  "Xabarni tahrirlash": "Редактировать сообщение",
  "Javob: {x}": "Ответ: {x}",
  siz: "вы",
  xodim: "сотрудник",
  "Fayl biriktirish": "Прикрепить файл",
  "Xabar matni": "Текст сообщения",
  "Xabarni tuzating...": "Исправьте сообщение...",
  "Xabar yozing…": "Напишите сообщение…",
  "Emoji qo'yish": "Вставить эмодзи",
  "Oxirgi ishlatilganlar": "Недавние",

  // ── Zakaz raqami va telefon (lookup) ──
  "Shu raqamdagi zakazlarni ko'rish": "Показать заказы по этому номеру",
  "Shu raqamdagi zakazlar": "Заказы по этому номеру",
  "Mos kelgan zakazlar": "Найденные заказы",
  "Zakazni qidirib bo'lmadi": "Не удалось выполнить поиск заказа",
  "Bu raqamdagi zakazlar sizda ko'rinmaydi": "Заказы по этому номеру вам не видны",
  "Bu raqam bo'yicha zakaz topilmadi": "По этому номеру заказы не найдены",
  "Zakaz topilmadi": "Заказ не найден",
  "Qo'ng'iroq qilish": "Позвонить",
  Nusxalash: "Копировать",
  "Yana {n} ta zakaz bor — eng yangi 20 tasi ko'rsatildi": "Ещё заказов: {n} — показаны 20 самых новых",
  "Yana {n} ta zakaz sizda ko'rinmaydi": "Ещё заказов, скрытых от вас: {n}",
  "Mijoz ko'rsatilmagan": "Клиент не указан",

  // ── Yo'naltirish ──
  "Faqat logist va bosh kuryer chatlariga — yozishma shaxsiy": "Только в чаты логистов и главных курьеров — переписка личная",
  "Xabar yo'naltirildi": "Сообщение переслано",
  "Xabarni yo'naltirishda xatolik": "Ошибка при пересылке сообщения",
  "Yo'naltirish uchun chat yo'q": "Нет чатов для пересылки",
  "Boshqa logist bilan yozishma ochilgach, xabarni unga yuborish mumkin bo'ladi.":
    "Когда откроется переписка с другим логистом, сообщение можно будет переслать ему.",
  "{n} ta chat tanlandi": "Выбрано чатов: {n}",
  "Chatni tanlang": "Выберите чат",

  // ── Zakaz oynasi: «Logistga yozish» ──
  "Logistga yozish": "Написать логисту",
  "Logist bilan chatni ochib bo'lmadi": "Не удалось открыть чат с логистом",

  // ── Xatolar ──
  "Bu foydalanuvchi faol emas": "Этот пользователь неактивен",
  "Bu suhbatda yozish yopilgan — yozishma faqat o'qish uchun": "В этом чате писать нельзя — переписка только для чтения",
  "Xabar juda uzun — ko'pi bilan {n} belgi": "Сообщение слишком длинное — не более {n} символов",
  "Fayl hajmi chegaradan katta": "Размер файла превышает лимит",
  "Fayl hajmi chegaradan katta — chegara {x}": "Размер файла превышает лимит — лимит {x}",
  "Bu turdagi faylni yuborib bo'lmaydi — dastur va sahifa fayllari taqiqlangan":
    "Такой файл отправить нельзя — программы и веб-страницы запрещены",
  "Tahrir muddati tugagan — bu xabarni endi tuzatib bo'lmaydi":
    "Срок редактирования истёк — это сообщение больше нельзя исправить",
  "Xabar topilmadi — suhbat eskirgan": "Сообщение не найдено — переписка устарела",
  "Kanal topilmadi": "Канал не найден",
  "Bu kanalga kirish huquqingiz yo'q": "У вас нет доступа к этому каналу",
  "Xabar bo'sh — matn yozing yoki fayl biriktiring": "Сообщение пустое — напишите текст или прикрепите файл",
  "Suhbatdosh topilmadi — ro'yxatni yangilang": "Собеседник не найден — обновите список",
  "Bu bo'lim sizning rolingizga ochiq emas": "Этот раздел недоступен для вашей роли",
  "Bu yozishma shaxsiy — uni faqat boshqa logist va bosh kuryer chatiga yuborish mumkin":
    "Эта переписка личная — её можно переслать только в другой чат логиста и главного курьера",
  "Bu xabar sizniki emas": "Это не ваше сообщение",
  "Fayl bo'sh — boshqasini tanlang": "Файл пустой — выберите другой",
  "Fayl juda katta — {x}. Bu tur uchun chegara: {y}.": "Файл слишком большой — {x}. Лимит для этого типа: {y}.",
  "Fayl yuborishda xatolik": "Ошибка отправки файла",
  "Xabar yuborilmadi": "Сообщение не отправлено",
  "Xabarni tahrirlashda xatolik": "Ошибка при редактировании сообщения",
  "Xabarni o'chirishda xatolik": "Ошибка при удалении сообщения",
};
