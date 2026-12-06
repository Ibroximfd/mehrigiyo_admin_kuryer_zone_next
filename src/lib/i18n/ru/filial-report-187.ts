import type { Dictionary } from "../matcher";

/**
 * «Filiallar hisoboti» (hujjat 178 A, javob 187): kartalar, filial sahifasi,
 * «Topshirdim», mahalliy nom, son ostidagi zakazlar; atkaz sababini tuzatish
 * (187 §7, logistsiz filial).
 */
export const FILIAL_REPORT_187: Dictionary = {
  // ── Sahifa va kartalar ──────────────────────────────────────────────────
  "Filiallar hisoboti": "Отчёт по филиалам",
  "Har filial: zakazlar holati, manzillar, pul va topshirilgani": "По каждому филиалу: статусы заказов, адреса, деньги и сдача",
  "Filiallar hisoboti serverda hali yo'q": "Отчёта по филиалам на сервере ещё нет",
  "Filiallar hisoboti sizga ochilmagan": "Отчёт по филиалам вам не открыт",
  "Hisobotni ochib bo'lmadi": "Не удалось открыть отчёт",
  "Filial topilmadi": "Филиал не найден",
  Filiallar: "Филиалы",
  "Sizga bog'langan faol markaz topilmadi. Filiallarni bosh logist sozlaydi.":
    "Активные центры, привязанные к вам, не найдены. Филиалы настраивает старший логист.",
  "Rasmiy nomi": "Официальное название",
  "Alohida pul hisobi hali boshlanmagan — zakazlar puli hozircha logist Kassasida":
    "Отдельный денежный учёт ещё не начат — деньги за заказы пока в кассе логиста",
  "Alohida pul hisobi boshlangan kun": "День начала отдельного денежного учёта",
  "Oxirgi yuklash": "Последняя загрузка",
  "Alohida pul hisobi": "Отдельный денежный учёт",
  "Pul — logist Kassasi orqali": "Деньги — через кассу логиста",
  "Logistsiz tasdiq": "Подтверждение без логиста",
  "Zakazlar fayldan": "Заказы из файла",
  "Hub filiallar puli": "Деньги хаб-филиалов",
  // ── Yangilangan kartalar (2026-12-06): davr / hozir guruhlari, pul cheki ──
  "Hamma filiallar": "Все филиалы",
  "Batafsil ko'rish": "Подробнее",
  "Sotuv jadvalidagi jami bilan bir xil": "Совпадает с итогом таблицы продаж",
  "Davr bo'yicha": "За период",
  Hozir: "Сейчас",
  "— sotuv ichida, ayirilmaydi": "— внутри продаж, не вычитается",
  "Karta (bosh kuryer yozgan):": "Карта (записал главный курьер):",
  "Logist Kassasidagi qatoringiz bilan bir xil. Pulni logistga topshirasiz, «Oldim»ni logist yozadi.":
    "Совпадает с вашей строкой в кассе логиста. Деньги сдаёте логисту, «Взял» отмечает логист.",
  "Davrda topshirish kerak": "Нужно сдать за период",
  "jami kerak {x}": "всего нужно {x}",
  "Zanjir boshlangan kun": "День начала цепочки",
  "Hamma filial bo'yicha — sotuv jadvalidagi jami bilan bir xil.": "По всем филиалам — совпадает с итогом таблицы продаж.",

  // ── Sonlar va pul ───────────────────────────────────────────────────────
  "davrda sizga kelgan": "пришло вам за период",
  "hozir kuryerda": "сейчас у курьера",
  "hozir, logist tasdig'ida": "сейчас, на подтверждении у логиста",
  "{x}: {n} — zakazlarni ochish": "{x}: {n} — открыть заказы",
  "yetkazilgan {n}": "доставлено {n}",
  "qo'shimcha {n}": "дополнительно {n}",
  "atkaz {n}": "отказ {n}",
  "skidkadan keyin": "после скидки",
  Kartaga: "На карту",
  "shundan, ayirilmaydi": "из них, не вычитается",
  "sotuvdan ayirilgan": "вычтено из продаж",
  "sotuv − onlayn": "продажи − онлайн",
  "Jami topshirish kerak": "Всего нужно сдать",
  "ortiqcha topshirilgan — keyingi kunga o'tadi": "сдано больше — переходит на следующий день",
  // Qavs va ikki nuqta chetdan kesiladi — kalit manbaning o'zidek to'liq.
  "Sotuvdan tasdiqlanmagan (kuryer bosgan, hali yopilmagan):": "Не подтверждено в продажах (курьер отметил, ещё не закрыто):",

  // ── Filial sahifasi ─────────────────────────────────────────────────────
  Pul: "Деньги",
  "Alohida hisob: pulni filialga o'zingiz topshirasiz va «Topshirdim» bilan yozasiz.":
    "Отдельный учёт: деньги сдаёте в филиал сами и отмечаете кнопкой «Сдал».",
  "Bu filial puli logist Kassasi orqali — hub filiallar bilan birga.": "Деньги этого филиала — через кассу логиста, вместе с хаб-филиалами.",
  "Bosh kuryerning kuryer-kunga qo'lda yozgan skidkasi va Click'i filialga bo'linmaydi — ular logist Kassasida qoladi.":
    "Скидка и Click, внесённые старшим курьером вручную за день курьера, по филиалам не делятся — они остаются в кассе логиста.",
  "Excel yuklab olindi": "Excel скачан",
  "«Topshirdim» uchun dopusk yo'q": "Нет доступа к «Сдал»",
  "Yozuv bekor qilindi": "Запись отменена",
  "Yozuvni bekor qilishda xatolik": "Ошибка при отмене записи",
  "Topshirilgan pul": "Сданные деньги",
  "Davrdagi yozuvlar. Bekor qilish — faqat o'zingiz yozgan va o'sha kuni.":
    "Записи за период. Отменить можно только свою запись и только в тот же день.",
  "Bu davrda yozuv yo'q": "За этот период записей нет",
  Kunlar: "Дни",
  "Kuryersiz — sizning o'rningizda yopilgan zakazlar.": "Без курьера — заказы, закрытые на вашем месте.",
  "Atkaz sabablari": "Причины отказа",
  "hozirgi holat": "текущее состояние",
  "Bu son uchun ro'yxat bo'sh.": "Для этого числа список пуст.",

  // ── «Topshirdim» oynasi va xatolari ─────────────────────────────────────
  "Topshirilgan pulni yozishda xatolik": "Ошибка при записи сданных денег",
  "· filialga topshirgan pulingiz qarzdan ayiriladi.": "· деньги, сданные в филиал, вычитаются из долга.",
  "So'mda": "В сумах",
  "Ixtiyoriy — kimga, qanday": "Необязательно — кому, как",
  "Kelajakdagi sanani tanlab bo'lmaydi": "Нельзя выбрать будущую дату",
  "Sana pul zanjiri boshlangan kundan oldin — yoki bu filialda zanjir hali boshlanmagan":
    "Дата раньше начала денежной цепочки — или в этом филиале цепочка ещё не начата",
  "Bu filial puli logist Kassasi orqali topshiriladi — bu yerda yozilmaydi":
    "Деньги этого филиала сдаются через кассу логиста — здесь не записываются",
  "Filial topilmadi — sahifani yangilang": "Филиал не найден — обновите страницу",
  "Yozuv topilmadi yoki boshqa bosh kuryerniki — ro'yxatni yangilang": "Запись не найдена или принадлежит другому старшему курьеру — обновите список",
  "Yozuv allaqachon bekor qilingan": "Запись уже отменена",
  "Faqat o'zingiz yozgan yozuvni va faqat yozilgan kuni bekor qilish mumkin":
    "Отменить можно только свою запись и только в день её создания",
  "«Topshirdim» uchun dopusk yo'q — uni asosiy filialning bosh logisti beradi":
    "Нет доступа к «Сдал» — его выдаёт старший логист основного филиала",
  "Kelajakdagi sanani tanlab bo'lmaydi — bugun yoki oldingi kunni tanlang": "Нельзя выбрать будущую дату — выберите сегодня или прошедший день",
  "Oraliq 93 kundan oshmasin — qisqaroq davr tanlang": "Период не больше 93 дней — выберите короче",
  "Sana noto'g'ri — davrni qayta tanlang": "Неверная дата — выберите период заново",
  "Filial topilmadi — u ro'yxatingizda yo'q": "Филиал не найден — его нет в вашем списке",

  // ── Mahalliy nom ────────────────────────────────────────────────────────
  "{x}: nomini o'zgartirish": "{x}: переименовать",
  "Nom saqlandi": "Название сохранено",
  "Rasmiy nom qaytdi": "Возвращено официальное название",
  "Filial nomi": "Название филиала",
  "Faqat sizning ekraningizda. Rasmiy nom": "Только на вашем экране. Официальное название",
  "Ekrandagi nom": "Название на экране",
  "Bo'sh qoldirsangiz — rasmiy nom ko'rinadi. Excel'da doim rasmiy nom.":
    "Если оставить пустым — будет видно официальное название. В Excel всегда официальное.",

  // ── Atkaz sababini tuzatish (187 §7) ────────────────────────────────────
  "Atkaz sababi": "Причина отказа",
  "Mijoz olmadi": "Клиент не забрал",
  "{x} — atkaz sababi o'zgardi": "{x} — причина отказа изменена",
  "Atkaz sababini o'zgartirishda xatolik": "Ошибка при изменении причины отказа",
  "· zakaz logistsiz yopilgan, sababni siz tuzatasiz.": "· заказ закрыт без логиста, причину исправляете вы.",
  "Majburiy — «Boshqa sabab» uchun": "Обязательно — для «Другая причина»",
  "Manzil sonini bu yerda o'zgartirib bo'lmaydi — uni logist tuzatadi.": "Число адресов здесь изменить нельзя — его исправляет логист.",
  "Bu filialda zakazni logist tasdiqlaydi — atkaz sababini logist tuzatadi":
    "В этом филиале заказ подтверждает логист — причину отказа исправляет логист",
  "Bu tuzatish sizga ochilmagan": "Это исправление вам не открыто",

  // ── Yo'lda qolganlar va zakazlar Excel'i (190 §3) ───────────────────────
  "Yo'lda qolganlar": "Не закрытые",
  "hozir: sizda, kuryerda va jarayonda": "сейчас: у вас, у курьера и в процессе",
  "Zakazlar Excel": "Excel заказов",
  "Filialga yuboriladigan ro'yxat. Sonlar hisobotdagi bilan bir xil.":
    "Список для отправки филиалу. Числа совпадают с отчётом.",
  "Tushgan zakazlar": "Поступившие заказы",
  "Davrda sizga kelgan zakazlar — sana tepadagi davrdan": "Заказы, поступившие вам за период — даты из периода сверху",
  "Hozir yopilmaganlar: sizda, kuryerda va jarayonda": "Сейчас не закрытые: у вас, у курьера и в процессе",
  "Hammasini tanlash": "Выбрать все",
  "Hammasini olib tashlash": "Снять все",
  "Kamida bitta filialni tanlang": "Выберите хотя бы один филиал",
  "Ro'yxat turi noto'g'ri — «Tushgan zakazlar» yoki «Yo'lda qolganlar» ni tanlang":
    "Неверный тип списка — выберите «Поступившие заказы» или «Не закрытые»",
  "Tanlangan filial ro'yxatingizda yo'q — sahifani yangilang": "Выбранного филиала нет в вашем списке — обновите страницу",
  "Filial hisobotlari uchun dopusk yo'q — uni asosiy filialning bosh logisti beradi":
    "Нет допуска к отчётам филиалов — его выдаёт главный логист основного филиала",
  "Zakazlar Excel'i serverda hali yo'q — backend kutilmoqda": "Excel заказов на сервере пока нет — ждём бэкенд",

  // ── Kassa: ayirilgan karta (190 §2) ─────────────────────────────────────
  "karta sotuv ichida": "карта внутри продаж",
  "Ayirilgan karta": "Вычтенная карта",

  // ── Javob 197: shoshilinch, bekor qilingan «Topshirdim», yuklashlar ──────
  "Shoshilinch (hozir)": "Срочные (сейчас)",
  "Bekor qilingan — summaga kirmaydi": "Отменено — не входит в сумму",
  "Fayldan yuklashlar": "Загрузки из файла",
  "Fayl nomini bossangiz — yuklash ochiladi.": "Нажмите на имя файла — откроется загрузка.",
  Yuklandi: "Загружено",
  Yaratildi: "Создано",
};
