import type { Dictionary } from "../matcher";

/**
 * Fayldan yuklash (hujjat 178-B, javob 189): yuklash oynasi, tarix, ko'rib
 * chiqish, qator tuzatish, tasdiq, natija va bekor qilish, xato kodlari.
 */
export const ORDER_IMPORT_189: Dictionary = {
  // ── Bo'lim va tarix ─────────────────────────────────────────────────────
  "Fayldan yuklash": "Загрузка из файла",
  "Filialdan kelgan Excel ro'yxatni zakazga aylantirish": "Превращение списка Excel из филиала в заказы",
  "Filialdan kelgan Excel ro'yxat zakazga aylanadi: server o'qiydi, siz har qatorni ko'rib chiqasiz va tasdiqlaysiz. Zakazlar to'g'ridan-to'g'ri sizga «Kelganlar» ga tushadi.":
    "Список Excel из филиала превращается в заказы: сервер читает, вы проверяете каждую строку и подтверждаете. Заказы попадают прямо к вам в «Поступившие».",
  "Fayl yuklash": "Загрузить файл",
  "Hali fayl yuklanmagan": "Файлы ещё не загружались",
  "Filialdan kelgan Excel ro'yxat filial vidjetidagi «Fayl yuklash» bilan yuklanadi — server o'qiydi, siz tasdiqlaysiz.":
    "Список Excel из филиала загружается кнопкой «Загрузить файл» в виджете филиала — сервер прочитает, вы подтвердите.",
  "Filiallar hisobotiga o'tish": "Перейти к отчёту по филиалам",
  "Filtr bo'yicha yuklash topilmadi": "По фильтру загрузок не найдено",
  "Filtrni o'zgartiring yoki tozalang.": "Измените или сбросьте фильтр.",
  Sanadan: "С даты",
  Sanagacha: "По дату",
  Sahifalar: "Страницы",
  Oldingi: "Назад",
  Keyingi: "Далее",
  "Jami {n} ta · {page}/{pages}-sahifa": "Всего {n} · стр. {page}/{pages}",
  "{page}/{pages}-sahifa": "стр. {page}/{pages}",
  "Shablon (AI ishlamadi)": "Шаблон (AI не сработал)",
  Shablon: "Шаблон",
  "Yaratildi: {created} · O'tkazildi: {skipped}": "Создано: {created} · Пропущено: {skipped}",
  "Fayldan yuklash sizga ochilmagan": "Загрузка из файла вам не открыта",
  "Fayldan yuklash serverda hali yo'q": "Загрузки из файла на сервере ещё нет",
  "Backend yangilanishi chiqishi bilan shu yerda ishlaydi. Qolgan bo'limlar odatdagidek.":
    "Заработает здесь после обновления бэкенда. Остальные разделы — как обычно.",
  "Yuklash topilmadi": "Загрузка не найдена",
  "U boshqa bosh kuryerniki yoki havola eskirgan.": "Она принадлежит другому главному курьеру или ссылка устарела.",
  "Yuklashlar ro'yxatiga": "К списку загрузок",
  Yuklashlar: "Загрузки",

  // ── Holatlar ────────────────────────────────────────────────────────────
  "O'qilmoqda": "Читается",
  "Ko'rib chiqish": "Проверка",
  "Zakazlar yaratilmoqda": "Заказы создаются",
  "Zakazlar yaratildi": "Заказы созданы",
  "O'qib bo'lmadi": "Не удалось прочитать",
  Yopilgan: "Закрыта",
  "Noma'lum holat": "Неизвестный статус",
  "Server holati: {status}. Sahifani yangilab ko'ring.": "Статус на сервере: {status}. Обновите страницу.",

  // ── Yuklash oynasi ──────────────────────────────────────────────────────
  "Fayldan zakaz yuklash": "Загрузка заказов из файла",
  "Filialdan kelgan Excel ro'yxat. Server o'qiydi, siz ko'rib chiqib tasdiqlaysiz — tasdiqsiz zakaz yaratilmaydi.":
    "Список Excel из филиала. Сервер читает, вы проверяете и подтверждаете — без подтверждения заказ не создаётся.",
  "Filialni tanlang": "Выберите филиал",
  "Sizga bog'langan filial topilmadi — filiallarni bosh logist sozlaydi.":
    "Привязанных к вам филиалов нет — филиалы настраивает главный логист.",
  ".xlsx yoki .csv, 10 MB gacha, 2000 qatorgacha": "XLSX или CSV, до 10 МБ, до 2000 строк",
  "Faylni tanlang yoki shu yerga tashlang": "Выберите файл или перетащите сюда",
  "O'qish yo'li": "Способ чтения",
  "«Avto» — AI ishlasa AI, ishlamasa shablon bo'yicha. Fayl odatda bir necha soniyada o'qiladi, shablonga aynan mos fayl — AI'siz.":
    "«Авто» — через AI, если он работает, иначе по шаблону. Файл обычно читается за несколько секунд, файл точно по шаблону — без AI.",
  "Shablonni yuklab olish": "Скачать шаблон",
  "Shablon yuklab olindi": "Шаблон скачан",
  "Shablonni yuklab bo'lmadi": "Не удалось скачать шаблон",
  "Fayl yuklandi — server o'qiyapti": "Файл загружен — сервер читает",
  "Bu fayl shu filialga avval ham yuklangan": "Этот файл уже загружался в этот филиал",
  "{n} ta zakaz yaratilgan": "создано {n} {n|заказ|заказа|заказов}",
  "Takror qatorlar ko'rib chiqishda belgilanadi": "Повторные строки будут отмечены при проверке",
  "Forma to'liq emas": "Форма заполнена не полностью",
  "Server yuklash raqamini qaytarmadi": "Сервер не вернул номер загрузки",
  "AI hozir ishlamayapti.": "AI сейчас не работает.",
  "{reason} Faqat shablon bo'yicha o'qiladi — faylni shablonga keltirib yuklang.":
    "{reason} Читается только по шаблону — приведите файл к шаблону и загрузите.",
  "AI limiti tugagan.": "Лимит AI исчерпан.",
  "AI xato qaytardi.": "AI вернул ошибку.",
  "Serverda AI yoqilmagan.": "На сервере AI не включён.",

  // ── Forma xatolari ──────────────────────────────────────────────────────
  "Faylni tanlang": "Выберите файл",
  "Eski .xls o'qilmaydi — Excel'da «.xlsx» qilib saqlab qayta tanlang":
    "Старый файл Excel 97–2003 не читается — сохраните его в формате XLSX и выберите снова",
  "Makrosli fayl qabul qilinmaydi — «.xlsx» qilib saqlang": "Файл с макросами не принимается — сохраните в формате XLSX",
  "Faqat .xlsx yoki .csv fayl": "Только файл XLSX или CSV",
  "Fayl 10 MB dan katta — bo'lib yuklang": "Файл больше 10 МБ — загрузите частями",
  "Fayl bo'sh": "Файл пустой",
  "Sanani tanlang": "Выберите дату",
  "Sana bugundan 7 kun oldin va 60 kundan keyin bo'lmasin": "Дата — не раньше 7 дней назад и не позже 60 дней вперёд",
  "Telefonni kiriting": "Введите телефон",
  "Telefon raqami to'liq emas": "Номер телефона неполный",
  "Kamida bitta mahsulot bo'lsin": "Нужен хотя бы один товар",
  "Har qatorda mahsulotni katalogdan tanlang": "В каждой строке выберите товар из каталога",
  "Soni 1 dan {n} gacha butun son bo'lsin": "Количество — целое число от 1 до {n}",
  "Summa 0 yoki undan katta butun son bo'lsin": "Сумма — целое число от 0 и больше",
  "AI holatini yuklashda xatolik": "Ошибка загрузки статуса AI",
  "Yuklashlar tarixini yuklashda xatolik": "Ошибка загрузки истории загрузок",
  "Yuklashni ochishda xatolik": "Ошибка при открытии загрузки",
  "Fayl 10 MB dan katta — server qabul qilmadi. Faylni bo'lib yuklang.":
    "Файл больше 10 МБ — сервер не принял. Загрузите файл частями.",
  "Bu fayl turi qabul qilinmaydi. Faqat .xlsx yoki .csv. Eski .xls faylni Excel'da «.xlsx» qilib saqlab qayta yuklang.":
    "Этот тип файла не принимается. Только XLSX или CSV. Старый файл Excel 97–2003 сохраните в формате XLSX и загрузите снова.",
  "Bu filial sizga bog'lanmagan yoki faol emas — ro'yxatdan boshqasini tanlang":
    "Этот филиал не привязан к вам или неактивен — выберите другой из списка",
  "Fayldan yuklash sizga ochilmagan — dopuskni bosh logist beradi": "Загрузка из файла вам не открыта — доступ выдаёт главный логист",
  "Yuklash topilmadi — u boshqa bosh kuryerniki yoki o'chirilgan": "Загрузка не найдена — она другого главного курьера или удалена",
  "Yuklash allaqachon tasdiqlangan yoki yopilgan — endi o'zgartirib bo'lmaydi":
    "Загрузка уже подтверждена или закрыта — изменить нельзя",
  "Qator topilmadi — ko'rib chiqishni yangilang": "Строка не найдена — обновите проверку",
  "So'rov kalitsiz ketdi — sahifani yangilab qayta urinib ko'ring": "Запрос ушёл без ключа — обновите страницу и попробуйте снова",
  "Tasdiqlanmagan qatorlar bor — avval ularni tasdiqlang": "Есть неподтверждённые строки — сначала подтвердите их",
  "Shu fayl boshqa yuklash bilan hozir zakazga aylantirilmoqda. U tugagach qayta urinib ko'ring.":
    "Этот файл сейчас превращается в заказы другой загрузкой. Попробуйте снова, когда она завершится.",
  "Bekor qilish muddati (24 soat) tugagan — zakazlarni endi alohida boshqarasiz":
    "Срок отмены (24 часа) истёк — теперь заказы управляются по отдельности",
  "Fayldan yuklash serverda hali yo'q — backend yangilanishi kutilmoqda":
    "Загрузки из файла на сервере ещё нет — ждём обновления бэкенда",

  // ── O'qib bo'lmadi (failed) ─────────────────────────────────────────────
  "AI hozir ishlamayapti": "AI сейчас не работает",
  "{reason} Faylni shablonga keltirib qayta yuklang — shablon AI'siz o'qiladi.":
    "{reason} Приведите файл к шаблону и загрузите снова — шаблон читается без AI.",
  "Faylni shablonga keltirib qayta yuklang — shablon AI'siz o'qiladi.":
    "Приведите файл к шаблону и загрузите снова — шаблон читается без AI.",
  "Fayl shablonga mos emas": "Файл не соответствует шаблону",
  "Ustunlar nomi va tartibi shablondagidek bo'lishi kerak. Shablonni yuklab oling yoki «Avto» bilan qayta yuklang.":
    "Названия и порядок столбцов должны быть как в шаблоне. Скачайте шаблон или загрузите снова в режиме «Авто».",
  "Faylni o'qib bo'lmadi": "Не удалось прочитать файл",
  "Fayl buzilgan yoki bo'sh. Excel'da ochib, «.xlsx» qilib qayta saqlang va yuklang.":
    "Файл повреждён или пуст. Откройте в Excel, сохраните в формате XLSX и загрузите.",
  "Fayl turi qabul qilinmaydi": "Тип файла не принимается",
  "Faqat .xlsx yoki .csv. Eski .xls faylni Excel'da «.xlsx» qilib saqlab qayta yuklang.":
    "Только XLSX или CSV. Старый файл Excel 97–2003 сохраните в формате XLSX и загрузите снова.",
  "O'qish juda uzoq davom etdi": "Чтение длилось слишком долго",
  "Server o'qishni to'xtatdi. Faylni kichikroq qismlarga bo'lib yuklang yoki shablon bilan yuklang.":
    "Сервер остановил чтение. Разбейте файл на меньшие части или загрузите по шаблону.",
  "Qatorlar to'liq o'qilmadi": "Строки прочитаны не полностью",
  "Fayldagi hamma qator ko'rib chiqishga tushmadi — natija ishonchsiz. Qayta yuklang yoki shablon bilan yuklang.":
    "Не все строки файла попали в проверку — результат ненадёжен. Загрузите снова или по шаблону.",
  "Serverda kutilmagan xato": "Непредвиденная ошибка на сервере",
  "Faylni qayta yuklab ko'ring. Takrorlansa — fayl bilan backendga xabar bering.":
    "Попробуйте загрузить файл снова. Если повторится — сообщите бэкенду, приложив файл.",
  "Sabab: {code}. Qayta yuklab ko'ring.": "Причина: {code}. Попробуйте загрузить снова.",
  "Qayta yuklab ko'ring.": "Попробуйте загрузить снова.",
  "Qayta yuklash": "Загрузить снова",
  "Yuklashni yopish": "Закрыть загрузку",
  "Yuklashni yopasizmi?": "Закрыть загрузку?",
  "Bu fayldan zakaz yaratilmaydi, yuklash tarixda «Yopilgan» bo'lib qoladi.":
    "Заказы из этого файла не будут созданы, загрузка останется в истории как «Закрыта».",
  "Bu fayldan zakaz yaratilmaydi, tuzatishlaringiz saqlanmaydi. Yuklash tarixda «Yopilgan» bo'lib qoladi.":
    "Заказы из этого файла не будут созданы, ваши правки не сохранятся. Загрузка останется в истории как «Закрыта».",
  "Yuklash yopildi": "Загрузка закрыта",
  "Yuklash yopildi — zakaz yaratilmadi": "Загрузка закрыта — заказы не созданы",
  "Yuklashni yopishda xatolik": "Ошибка при закрытии загрузки",
  "Yuklash yopilgan": "Загрузка закрыта",
  "Bu fayldan zakaz yaratilmagan. Tasdiqlanmagan yuklash 24 soatdan keyin o'zi yopiladi.":
    "Заказы из этого файла не создавались. Неподтверждённая загрузка закрывается сама через 24 часа.",

  // ── Sarlavha va kutish ──────────────────────────────────────────────────
  "Asl fayl": "Исходный файл",
  "Asl faylni yuklab bo'lmadi": "Не удалось скачать исходный файл",
  "Fayl qatorlari: {n}": "Строк в файле: {n}",
  "AI o'qidi": "Прочитал AI",
  "Shablon bo'yicha o'qildi": "Прочитано по шаблону",
  "AI ishlamadi — shablon ishlatildi": "AI не сработал — использован шаблон",
  "Takror qatorlar «Takror» belgisi bilan chiqariladi — qayta yaratishdan oldin tekshiring.":
    "Повторные строки помечены «Повтор» — проверьте перед повторным созданием.",
  "Server faylni o'qiyapti": "Сервер читает файл",
  "O'qish jarayoni": "Ход чтения",
  "Yaratish jarayoni": "Ход создания",
  "Bo'laklar: {done} / {total}": "Части: {done} / {total}",
  "Qatorlar: {done} / {total}": "Строки: {done} / {total}",
  "Bo'laklar": "Части",
  Qatorlar: "Строки",
  Yuklash: "Загрузить",
  "Odatda bir necha soniya. Sahifani yopsangiz ham o'qish davom etadi — tarixdan qaytib ochasiz.":
    "Обычно несколько секунд. Если закроете страницу, чтение продолжится — откроете из истории.",
  "Ko'p qatorli yuklash fonda yaratiladi. Sahifani yopsangiz ham davom etadi — natija shu yerda chiqadi.":
    "Большая загрузка создаётся в фоне. Если закроете страницу, процесс продолжится — результат появится здесь.",

  // ── Ko'rib chiqish ──────────────────────────────────────────────────────
  "Qatorlar (zakaz)": "Строки (заказы)",
  "Zakaz bo'ladi": "Станут заказами",
  Ogohlantirish: "Предупреждение",
  Xato: "Ошибка",
  Takror: "Повтор",
  "Kiritilgan va xatosiz qatorlar": "Включённые строки без ошибок",
  "Tasdiqlanmagan qatorlar: {rows}. Taxminiy mahsulotni yoki shubhali summani tasdiqlang.":
    "Неподтверждённые строки: {rows}. Подтвердите предполагаемый товар или подозрительную сумму.",
  Hammasi: "Все",
  Tasdiqlanmagan: "Не подтверждены",
  "Qatorlar filtri": "Фильтр строк",
  "Xatolar fayli": "Файл ошибок",
  "Xatolar fayli yuklab olindi": "Файл ошибок скачан",
  "Xatolar faylini yuklab bo'lmadi": "Не удалось скачать файл ошибок",
  "Ko'rinayotganlarni tanlash": "Выбрать видимые",
  "Tanlandi: {n}": "Выбрано: {n}",
  Kiritish: "Включить",
  "Chiqarib tashlash": "Исключить",
  "Taxminiy mahsulotni tasdiqlash": "Подтвердить предполагаемый товар",
  "Tanlovni bekor qilish": "Снять выбор",
  "Ommaviy tasdiq faqat taxminiy mahsulotni tasdiqlaydi: shubhali summani tasdiqlamaydi va mahsulot mosligini eslab qolmaydi. Moslik eslab qolinishi uchun mahsulotni qatorni ochib tanlang.":
    "Массовое подтверждение подтверждает только предполагаемый товар: подозрительную сумму не подтверждает и соответствие товара не запоминает. Чтобы соответствие запомнилось, откройте строку и выберите товар.",
  "Faylda zakaz qatori topilmadi": "В файле не найдено строк заказов",
  "Server fayldan birorta ham qator o'qimadi. Faylni tekshirib qayta yuklang.":
    "Сервер не прочитал из файла ни одной строки. Проверьте файл и загрузите снова.",
  "Bu filtrda qator yo'q": "В этом фильтре строк нет",
  "Hammasini ko'rsatish": "Показать все",
  "Yana ko'rsatish": "Показать ещё",
  "Zakaz bo'ladi: {included}": "Станут заказами: {included}",
  "Kiritilgan va xatosiz qatorlar zakaz bo'ladi": "Включённые строки без ошибок станут заказами",
  "Zakazlarni yaratish": "Создать заказы",
  "Takror zakaz yaratilsinmi?": "Создать повторный заказ?",
  "Shu mijozga shu mahsulotlar bilan {order} zakaz bor.": "У этого клиента уже есть заказ {order} с этими товарами.",
  "Shu mijozga shu mahsulotlar bilan zakaz bor.": "У этого клиента уже есть заказ с этими товарами.",
  "Kiritsangiz, ikkinchi zakaz yaratiladi. Faqat mijoz haqiqatan qayta buyurtma bergan bo'lsa kiriting.":
    "Если включите, будет создан второй заказ. Включайте, только если клиент действительно заказал повторно.",
  "Baribir kiritish": "Всё равно включить",
  "Zakazlar yaratilsinmi?": "Создать заказы?",
  "Kiritilgan va xatosiz qatorlar zakaz bo'ladi va sizga «Kelganlar» ga tushadi.":
    "Включённые строки без ошибок станут заказами и попадут к вам в «Поступившие».",
  "Yaratilgandan keyin 24 soat ichida bekor qilish mumkin — kuryerga berilgan zakaz qoladi.":
    "В течение 24 часов после создания можно отменить — заказ, переданный курьеру, останется.",
  Yaratish: "Создать",
  Saqlandi: "Сохранено",
  "Qatorni saqlashda xatolik": "Ошибка при сохранении строки",
  "Qatorlarni saqlashda xatolik": "Ошибка при сохранении строк",
  "Zakazlarni yaratishda xatolik": "Ошибка при создании заказов",
  "Takror qatorlar ommaviy kiritilmaydi": "Повторные строки массово не включаются",
  "Ularni bittadan ochib, ko'rib kiriting.": "Откройте их по одной, проверьте и включите.",
  "Tasdiqlanmagan qatorlar bor": "Есть неподтверждённые строки",
  "Ular ro'yxatda ochildi — taxminiy mahsulot va shubhali summani tasdiqlab, qayta bosing.":
    "Они открыты в списке — подтвердите предполагаемый товар и подозрительную сумму и нажмите снова.",
  "Server javobi kelmadi": "Сервер не ответил",
  "Qayta bosing — zakazlar ikki marta yaratilmaydi. Holat tekshirilmoqda.":
    "Нажмите снова — заказы не создадутся дважды. Проверяем статус.",
  "Zakazlar fonda yaratilmoqda — natija shu sahifada chiqadi": "Заказы создаются в фоне — результат появится на этой странице",

  // ── Qator kartasi ───────────────────────────────────────────────────────
  "{n}-qator": "строка {n}",
  "{from}–{to}-qatorlar": "строки {from}–{to}",
  "Qatorni tanlash": "Выбрать строку",
  "Takror — siz kiritgansiz": "Повтор — включён вами",
  "Zakazga kiritish": "Включить в заказы",
  Belgilar: "Отметки",
  "Xatoni tuzatmaguncha bu qatordan zakaz yaratilmaydi.": "Пока ошибка не исправлена, заказ из этой строки не создаётся.",
  "Tasdiq kerak: {reasons}": "Нужно подтверждение: {reasons}",
  "sabab ko'rsatilmagan": "причина не указана",
  "Ismsiz mijoz": "Клиент без имени",
  "Zona yo'q — tumanni tekshiring": "Нет зоны — проверьте район",
  "Katalog bo'yicha": "По каталогу",
  Faylda: "В файле",
  "Faylda: {raw}": "В файле: {raw}",
  "Yakuniy summa": "Итоговая сумма",
  Ustama: "Наценка",
  "Summa shubhali (0 yoki katalog narxidan juda farq qiladi). Tekshirib, aniq tasdiqlang — tasdiqsiz zakaz yaratilmaydi.":
    "Сумма подозрительная (0 или сильно отличается от цены каталога). Проверьте и явно подтвердите — без подтверждения заказ не создаётся.",
  "Summani tasdiqlash": "Подтвердить сумму",
  "Faylda zakaz №:": "№ заказа в файле:",
  "Shu mijozga shu mahsulotlar bilan zakaz bor:": "У этого клиента уже есть заказ с этими товарами:",
  "Mijozning boshqa ochiq zakazi bor": "У клиента есть другой открытый заказ",
  "Kuryer berilmagan": "Курьер не назначен",
  "Fayldagi asl qator": "Исходная строка файла",

  // ── Qator kodlari (178 B.2 + 189) ───────────────────────────────────────
  "Telefon noto'g'ri": "Неверный телефон",
  "Mahsulot aniqlanmadi": "Товар не определён",
  "Mahsulot katalogda topilmadi": "Товар не найден в каталоге",
  "Qator o'qilmadi": "Строка не прочитана",
  "Bu mahsulot donalab sotilmaydi": "Этот товар не продаётся поштучно",
  "Mahsulot taxminiy — tasdiqlang": "Товар предположительный — подтвердите",
  "Mahsulot shu filial ro'yxatida yo'q": "Товара нет в списке этого филиала",
  "Mahsulot sklad nazoratida emas": "Товар не под складским контролем",
  "Viloyatlaringizdan tashqarida": "За пределами ваших областей",
  "Summa katalog narxidan farq qiladi": "Сумма отличается от цены каталога",
  "Faylda summa yo'q — katalog narxi olindi": "В файле нет суммы — взята цена каталога",
  "Summa shubhali — alohida tasdiqlang": "Сумма подозрительная — подтвердите отдельно",
  "Takror: shu mijozga shu mahsulotlar bilan zakaz bor": "Повтор: у клиента уже есть заказ с этими товарами",
  "Fayl ichida takror qator": "Повторная строка внутри файла",
  "Saqlangan moslik": "Сохранённое соответствие",
  "Katalog bo'yicha aniq": "Точно по каталогу",
  "AI taklifi": "Предложение AI",
  "Siz tanlagansiz": "Выбрано вами",

  // ── Qatorni tuzatish ────────────────────────────────────────────────────
  "Qatorni tuzatish · {row}": "Исправление строки · {row}",
  "Faqat o'zgartirganingiz saqlanadi. Katalogdan tanlagan mahsulotingiz shu filial uchun eslab qolinadi.":
    "Сохраняется только изменённое. Товар, выбранный из каталога, запоминается для этого филиала.",
  "Qo'shimcha telefon": "Дополнительный телефон",
  "Qo'shimcha telefon: {phone}": "Доп. телефон: {phone}",
  "Bo'sh — yuklash sanasi ({date})": "Пусто — дата загрузки ({date})",
  "Viloyatni tanlang": "Выберите область",
  "Avval viloyat": "Сначала область",
  "Katalogdan tanlang": "Выберите из каталога",
  Birlik: "Единица",
  "Mahsulotni olib tashlash": "Убрать товар",
  "Mahsulot qo'shish": "Добавить товар",
  "Bo'sh — fayldagi summa ({file}). Katalog bo'yicha: {catalog}": "Пусто — сумма из файла ({file}). По каталогу: {catalog}",
  "Siz yozgan summa tasdiqlangan hisoblanadi. Mahsulot yoki son o'zgarsa, shubhali summa tasdig'i qayta kerak bo'ladi.":
    "Введённая вами сумма считается подтверждённой. Если изменятся товар или количество, подтверждение подозрительной суммы понадобится снова.",
  "Ko'rsatilmagan (naqd)": "Не указано (наличные)",
  "Qator saqlandi": "Строка сохранена",
  "O'zgarish yo'q": "Изменений нет",

  // ── Natija va bekor qilish ──────────────────────────────────────────────
  "Zakaz yaratildi": "Создано заказов",
  "O'tkazildi": "Пропущено",
  Tasdiqlangan: "Подтверждено",
  "O'tkazilgan qatorlar": "Пропущенные строки",
  "Bu qatorlardan zakaz yaratilmadi. Xatolar faylini filialga qaytarib tuzattirish mumkin.":
    "Из этих строк заказы не созданы. Файл ошибок можно вернуть филиалу на исправление.",
  "Siz chiqarib tashlagansiz": "Исключено вами",
  "CRM'da lid holati topilmadi": "Статус лида в CRM не найден",
  "Zakaz yaratilmadi (server xatosi)": "Заказ не создан (ошибка сервера)",
  "Sabab ko'rsatilmagan": "Причина не указана",
  "Kuryerga berilgan — qoldi": "Передан курьеру — оставлен",
  "Yopilgan yoki natijasi bor — qoldi": "Закрыт или есть результат — оставлен",
  "Lid o'chirildi (tarixi yo'q edi)": "Лид удалён (истории не было)",
  "Lid qoldi": "Лид оставлен",
  "Lid avvalgi joyiga qaytdi": "Лид вернулся на прежнее место",
  "Yuklash bekor qilindi": "Загрузка отменена",
  "Bekor qilindi: {cancelled} · Qoldi: {kept}": "Отменено: {cancelled} · Оставлено: {kept}",
  "Yuklashni bekor qilishda xatolik": "Ошибка при отмене загрузки",
  "Bu yuklash bekor qilingan. Qolgan zakazlarni odatdagidek boshqarasiz.":
    "Эта загрузка отменена. Оставшимися заказами управляете как обычно.",
  "Bekor qilib bo'lmaydi: 24 soatlik muddat tugagan yoki bekor qilsa bo'ladigan zakaz qolmagan.":
    "Отменить нельзя: срок 24 часа истёк или не осталось заказов, которые можно отменить.",
  "Xato yuklangan bo'lsa, {until} gacha bekor qilish mumkin.": "Если загружено ошибочно, можно отменить до {until}.",
  "Xato yuklangan bo'lsa, 24 soat ichida bekor qilish mumkin.": "Если загружено ошибочно, можно отменить в течение 24 часов.",
  "Yuklashni bekor qilish": "Отменить загрузку",
  "Yuklash bekor qilinsinmi?": "Отменить загрузку?",
  "Kuryerga berilmagan ochiq zakazlar bekor qilinadi. Bu atkaz va bekor statistikasiga kirmaydi.":
    "Открытые заказы, не переданные курьеру, будут отменены. Это не попадёт в статистику отказов и отмен.",
  "Kuryerga berilgan, yopilgan yoki natijasi bor zakaz qoladi. Shu yuklash yaratgan tarixsiz lid o'chiriladi, avvaldan bor lid avvalgi joyiga qaytadi.":
    "Заказы, переданные курьеру, закрытые или с результатом, останутся. Лид без истории, созданный этой загрузкой, удаляется; ранее существовавший лид возвращается на прежнее место.",
  "Bekor qilish natijasi": "Результат отмены",
  "Bekor qilindi": "Отменено",
  Qoldi: "Оставлено",
  "Bekor qilinadigan zakaz topilmadi.": "Заказов для отмены не найдено.",
  "Yaratilgan zakazlar": "Созданные заказы",
  "Jami {n} ta · hozirgi holati bilan": "Всего {n} · в текущем статусе",
  "Hozirgi holati bilan — bosilsa to'liq ma'lumot": "В текущем статусе — нажмите для подробностей",
  "Zakaz yaratilmadi": "Заказы не созданы",
  "Hamma qator o'tkazib yuborilgan.": "Все строки пропущены.",

  // ── Zakaz ro'yxati va detali ────────────────────────────────────────────
  Fayldan: "Из файла",
  "Fayldan:": "Из файла:",
  "Fayldan yuklandi": "Загружен из файла",

  // ── Mosliklar: kim saqlagan (E2E 2026-12-06, 40) ─────────────────────────
  Saqladi: "Сохранил",

  // ── Javob 197: tez o'qish, tashlangan qatorlar, takrorlar ──────────────────
  "AI ustunlarni aniqladi, qatorlarni dastur o'qidi": "AI определил столбцы, строки прочитала программа",
  "{n} soniyada o'qildi": "прочитано за {n} сек",
  "Faylda {n} qator tashlab yuborildi — zakaz emas": "Пропущено строк в файле: {n} — это не заказы",
  Sarlavha: "Заголовок",
  "Ustun nomlari": "Названия столбцов",
  "Jami qatori": "Строка итога",
  "Bo'sh qator": "Пустая строка",
  "Fayldagi {n}-qator bilan bir xil": "Совпадает со строкой {n} файла",
  "Boshqa bosh kuryerda shu mijozga shu mahsulotlar bilan zakaz bor":
    "У другого главного курьера уже есть заказ этого клиента с этими товарами",
  "Boshqa bosh kuryerda shu mijozga shu mahsulotlar bilan zakaz bor.":
    "У другого главного курьера уже есть заказ этого клиента с этими товарами.",
  "Bu mijozda boshqa bosh kuryerda ochiq zakaz bor": "У этого клиента есть открытый заказ у другого главного курьера",
};
