import type { Dictionary } from "../matcher";

/**
 * «Qo'llanma» bo'limi (hujjatlar 183/184, javob 194) — ruscha nomi
 * «Руководство» (egasi qarori). Atamalar 184 §9 jadvalidan; CRM dagi
 * `qollanma-183.ts` bilan bir xil.
 */
export const QOLLANMA_183: Dictionary = {
  // ── Bo'lim, menyu ─────────────────────────────────────────────────────────
  "Qo'llanma": "Руководство",
  "Qo'llanma hali yoqilmagan": "Руководство пока не включено",
  "Server bu bo'limni qo'llab-quvvatlashi bilan darslar shu yerda chiqadi.":
    "Уроки появятся здесь, как только сервер включит этот раздел.",
  "Yangi darslar: {n}": "Новые уроки: {n}",
  "Umumiy natija": "Общий результат",
  "{n} darsdan {n2} tasi ko'rildi · {x}": "Просмотрено {n2} из {n} {n|урока|уроков|уроков} · {x}",

  // ── Ro'yxat, qidiruv, bo'sh holatlar ─────────────────────────────────────
  "Yo'nalish": "Направление",
  "Davom ettirish": "Продолжить",
  "Dars qidirish…": "Поиск урока…",
  "Ko'rilmaganlar": "Непросмотренные",
  "Faqat sizga ochiq darslar ko'rsatilgan": "Показаны только доступные вам уроки",
  "Boshqa darslar": "Другие уроки",
  "Hozircha darslar yo'q": "Уроков пока нет",
  "Yangi dars chiqishi bilan shu yerda paydo bo'ladi va menyuda belgi yonadi.":
    "Новый урок появится здесь, а в меню загорится отметка.",
  "Bu yo'nalishda hozircha dars yo'q": "В этом направлении уроков пока нет",
  "Darslar chiqishi bilan shu yerda paydo bo'ladi.": "Уроки появятся здесь после публикации.",
  "Ko'rilmagan dars qolmadi": "Непросмотренных уроков не осталось",
  "Bu yo'nalishdagi hamma darslarni ko'rgansiz.": "Вы посмотрели все уроки этого направления.",
  "Boshqa so'z bilan qidirib ko'ring.": "Попробуйте другое слово.",
  "«{x}» bo'yicha dars topilmadi": "По запросу «{x}» уроки не найдены",
  "Darslarni yuklab bo'lmadi": "Не удалось загрузить уроки",
  "Internet yo'q — saqlangan ro'yxat ko'rsatilmoqda": "Нет интернета — показан сохранённый список",
  "Belgilab bo'lmadi": "Не удалось отметить",

  // ── Dars kartasi va holatlar ──────────────────────────────────────────────
  Yangi: "Новый",
  Yangilandi: "Обновлён",
  Yangilanmoqda: "Обновляется",
  "Ko'rildi": "Просмотрено",
  "Ko'rilgan": "Просмотрен",
  "{n} % ko'rildi": "Просмотрено {n} %",
  "Video tayyorlanmoqda": "Видео готовится",
  "Bir necha daqiqadan keyin qayta oching.": "Откройте снова через несколько минут.",
  "{n} son": "{n} сек",
  "{n} daq": "{n} мин",
  "{n} soat": "{n} ч",
  "{n} soat {n2} daq": "{n} ч {n2} мин",

  // ── Dars sahifasi ─────────────────────────────────────────────────────────
  "Darslarga qaytish": "К урокам",
  "Darsni yuklab bo'lmadi": "Не удалось загрузить урок",
  "Bu dars topilmadi yoki sizga ochiq emas": "Урок не найден или недоступен",
  "Bu dars yangilanmoqda — saytdagi ko'rinish videodagidan biroz farq qilishi mumkin.":
    "Урок обновляется — интерфейс на сайте может немного отличаться от видео.",
  Boblar: "Главы",
  "Bo'lim darslari": "Уроки раздела",
  "Dars ko'rildi": "Урок просмотрен",
  "Natijangiz saqlandi.": "Результат сохранён.",
  "Jarayon saqlanmadi": "Прогресс не сохранён",

  // ── Fikr ──────────────────────────────────────────────────────────────────
  "Bu dars foydali bo'ldimi?": "Был ли урок полезен?",
  Ha: "Да",
  "Nima tushunarsiz bo'ldi? (ixtiyoriy)": "Что было непонятно? (необязательно)",
  "Rahmat! Fikringiz yuborildi.": "Спасибо! Отзыв отправлен.",
  "Fikr yuborilmadi": "Отзыв не отправлен",

  // ── Pleyer ────────────────────────────────────────────────────────────────
  "Ijro etish": "Воспроизвести",
  "Ijro etish (K)": "Воспроизвести (K)",
  "To'xtatish (K)": "Пауза (K)",
  "Oldingi dars": "Предыдущий урок",
  "Oldingi dars (Shift+P)": "Предыдущий урок (Shift+P)",
  "Keyingi dars": "Следующий урок",
  "Keyingi dars (Shift+N)": "Следующий урок (Shift+N)",
  "Ovozni yoqish": "Включить звук",
  "Ovozni o'chirish": "Выключить звук",
  "Ovozni yoqish (M)": "Включить звук (M)",
  "Ovozni o'chirish (M)": "Выключить звук (M)",
  "Ovoz balandligi": "Громкость",
  "Vaqt chizig'i": "Шкала времени",
  Subtitr: "Субтитры",
  "Subtitr (C)": "Субтитры (C)",
  "O'zbekcha": "Узбекский",
  Sozlamalar: "Настройки",
  Sifat: "Качество",
  Tezlik: "Скорость",
  Oddiy: "Обычная",
  Avto: "Авто",
  "Avto ({x})": "Авто ({x})",
  "Kino rejimi": "Режим кинотеатра",
  "Kino rejimi (T)": "Режим кинотеатра (T)",
  "Kichik oyna": "Картинка в картинке",
  "To'liq ekran": "На весь экран",
  "To'liq ekran (F)": "На весь экран (F)",
  "To'liq ekrandan chiqish": "Выйти из полноэкранного режима",
  "To'liq ekrandan chiqish (F)": "Выйти из полноэкранного режима (F)",
  "Internet sekin — sifat pasaytirildi": "Медленный интернет — качество снижено",
  "Internet yo'q — ulanish tiklanganda davom etadi": "Нет интернета — продолжим после восстановления связи",
  "Video sekin yuklanmoqda": "Видео загружается медленно",
  "Internet sekin. Past sifatda davom ettirsangiz, to'xtashlar kamayadi.":
    "Медленный интернет. В низком качестве будет меньше остановок.",
  "Past sifatda davom etish": "Продолжить в низком качестве",
  "Past sifatda ochish": "Открыть в низком качестве",
  "Videoni yuklab bo'lmadi": "Не удалось загрузить видео",
  "Internetni tekshirib, qayta urinib ko'ring.": "Проверьте интернет и попробуйте снова.",
  "Dars tugadi": "Урок закончился",
  "Bo'lim tugadi": "Раздел закончился",
  "{n} soniyadan keyin boshlanadi": "Начнётся через {n} сек",
  "Hozir ko'rish": "Смотреть сейчас",
  "Qayta ko'rish": "Пересмотреть",
};
