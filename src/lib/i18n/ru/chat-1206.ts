import type { Dictionary } from "../matcher";

/**
 * Chat faqat yozilgandan keyin (egasi, 2026-12-06): «Yangi chat» paneli,
 * ovozli xabar, reaksiyalar, faylni sudrab tashlash. Iboralar logist saytidagi
 * «Bosh kuryerlar» bo'limi tarjimasi bilan bir xil.
 */
export const CHAT_1206: Dictionary = {
  // ── Ro'yxat va «Yangi chat» ──
  "Yangi chat": "Новый чат",
  Chatlar: "Чаты",
  "Chatlarga qaytish": "Назад к чатам",
  "Logistni tanlang — chat birinchi xabardan keyin ro'yxatda qoladi":
    "Выберите логиста — чат останется в списке после первого сообщения",
  "Hali yozishma yo'q": "Переписки пока нет",
  "Logistga birinchi bo'lib yozing — chat shu yerda paydo bo'ladi.":
    "Напишите логисту первым — чат появится здесь.",
  "Yangi chat boshlash": "Начать новый чат",
  "Chat bor": "Чат есть",
  "Chatni tanlang yoki yangisini boshlang": "Выберите чат или начните новый",

  // ── Ovozli xabar ──
  "Ovozli xabar yozish": "Записать голосовое сообщение",
  "Ovoz yozilmoqda": "Идёт запись",
  "Yozishni bekor qilish": "Отменить запись",
  "Ovozli xabarni yuborish": "Отправить голосовое сообщение",
  "Mikrofonga ruxsat berilmadi — brauzer sozlamalarida ruxsat bering":
    "Нет доступа к микрофону — разрешите его в настройках браузера",

  // ── Reaksiyalar (logist saytidagi bilan bir xil) ──
  Reaksiyalar: "Реакции",
  Yoqdi: "Нравится",
  "Zo'r": "Супер",
  Kulgili: "Смешно",
  Hayratda: "Удивительно",
  Bajarildi: "Выполнено",
  "va yana {n} kishi": "и ещё {n}",
  "Reaksiya qo'yishda xatolik": "Ошибка при добавлении реакции",
  "Reaksiyani olib tashlashda xatolik": "Ошибка при удалении реакции",

  // ── Faylni sudrab tashlash ──
  "Faylni shu yerga tashlang": "Перетащите файл сюда",
  "Rasm, hujjat yoki ovoz — darhol yuboriladi": "Фото, документ или аудио — отправится сразу",
};
