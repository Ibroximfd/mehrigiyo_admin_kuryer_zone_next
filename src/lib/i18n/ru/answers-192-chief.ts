import type { Dictionary } from "../matcher";

/**
 * Javob 192 (bosh kuryer qismi): atkaz sabablari va xatolari, hub Kassasi
 * kartasi, yuklash tarixi holat guruhlari, takrorlarni ommaviy kiritish,
 * «Mosliklar», zakazni bergan logist.
 */
export const ANSWERS_192_CHIEF: Dictionary = {
  // ── §3.2 Atkaz sababi (server ro'yxati, CRM matnlari) ───────────────────
  "Mijoz fikridan qaytdi": "Клиент передумал",
  "Mijoz arzonroq topdi": "Клиент нашёл дешевле",
  "Noto'g'ri mahsulot": "Не тот товар",
  "Yetkazish juda uzoq": "Слишком долгая доставка",
  "Xato buyurtma": "Ошибочный заказ",
  "Zakaz atkaz emas — sababni faqat atkaz zakazda tuzatsa bo'ladi":
    "Заказ не в отказе — причину можно исправить только у отказанного заказа",
  "Bu sabab qabul qilinmaydi. Mumkin: {x}": "Эта причина не принимается. Допустимо: {x}",

  // ── §3.5 Hub filiallar puli: karta ──────────────────────────────────────
  "Karta (bosh kuryer yozgan)": "Карта (записал главный курьер)",
  "sotuv ichida": "внутри продаж",
  "{x} dan sotuv ichida": "внутри продаж с {x}",
  "{x} gacha bo'lgan kunlar": "дни до {x}",
  "Davrda {x} dan oldingi kunlar ham bor: o'sha kunlarda karta hali ayirilgan edi — «Ayirilgan karta».":
    "В периоде есть дни до {x}: в те дни карта ещё вычиталась — «Вычтенная карта».",

  // ── §4.2 Tarix: holat guruhlari ─────────────────────────────────────────
  "E'tibor kerak: ko'rib chiqish yoki xato": "Требуют внимания: проверка или ошибка",
  "Jarayonda: o'qilmoqda yoki yaratilmoqda": "В процессе: чтение или создание",

  // ── §4.4 Takrorlarni ommaviy kiritish ───────────────────────────────────
  "Takror qatorlar ham kiritilsinmi?": "Включить и повторяющиеся строки?",
  "Tanlanganlar ichida {x} ta takror qator bor: shu mijozga shu mahsulotlar bilan zakaz allaqachon bor.":
    "Среди выбранных повторяющихся строк: {x} — у этого клиента уже есть заказ с такими товарами.",
  "Kiritsangiz, ular uchun ham ikkinchi zakaz yaratiladi. Faqat mijozlar haqiqatan qayta buyurtma bergan bo'lsa kiriting.":
    "Если включить, для них тоже будет создан второй заказ. Включайте, только если клиенты действительно заказали повторно.",

  // ── §4.5 Mosliklar ──────────────────────────────────────────────────────
  Mosliklar: "Соответствия",
  "Moslik o'chirildi": "Соответствие удалено",
  "Moslik allaqachon o'chirilgan": "Соответствие уже удалено",
  "Moslikni o'chirishda xatolik": "Ошибка при удалении соответствия",
  "Fayldagi mahsulot nomi katalogdagi qaysi mahsulot ekanini server eslab qoladi — ko'rib chiqishda mahsulotni qo'lda tanlaganingizda. Noto'g'ri moslikni o'chirsangiz, keyingi faylda bu nom qayta aniqlanadi.":
    "Сервер запоминает, какому товару каталога соответствует название из файла, — когда вы выбираете товар вручную при проверке. Если удалить неверное соответствие, в следующем файле это название определится заново.",
  "Fayldagi nom yoki mahsulot": "Название из файла или товар",
  "Sizga filial bog'lanmagan": "К вам не привязан ни один филиал",
  "Mosliklar filial bo'yicha saqlanadi. Filialni bosh logist bog'laydi.":
    "Соответствия хранятся по филиалам. Филиал привязывает главный логист.",
  "Mosliklar har filialda alohida.": "Соответствия у каждого филиала свои.",
  "Mosliklar serverda hali yo'q": "Соответствий на сервере пока нет",
  "Mosliklar sizga ochilmagan": "Соответствия вам не открыты",
  "Bu filialda saqlangan moslik yo'q": "В этом филиале нет сохранённых соответствий",
  "Ko'rib chiqishda mahsulotni qo'lda tanlasangiz, moslik shu yerda paydo bo'ladi.":
    "Если при проверке выбрать товар вручную, соответствие появится здесь.",
  "Qidiruv bo'yicha moslik topilmadi": "По запросу соответствий не найдено",
  "Moslik o'chirilsinmi?": "Удалить соответствие?",
  "Keyingi fayllarda bu nom qayta aniqlanadi yoki qo'lda tanlanadi. Yaratilgan zakazlar o'zgarmaydi.":
    "В следующих файлах это название определится заново или будет выбрано вручную. Созданные заказы не изменятся.",

  // ── §2.1 Zakazni bergan logist ──────────────────────────────────────────
  "Zakazni bergan logist": "Логист, передавший заказ",
  "Boshqa logist": "Другой логист",
};
