import type { Dictionary } from "../matcher";

/** Bosh kuryer sayti: zakazlar, kuryerlar, zonalar, sklad, kassa, moliya. */
export const CHIEF: Dictionary = {
  "{n} zakaz": "{n} {n|заказ|заказа|заказов}",
  // ── Bosh kuryer sayti (alohida, 2026-10-30) ─────────────────────────
  "Bosh kuryer: zakazlarni zona bo'yicha taqsimlash, kuryerlar, zonalar, sklad, kassa va moliya":
    "Старший курьер: распределение заказов по зонам, курьеры, зоны, склад, касса и финансы",
  "Zakazlar, kuryerlar, sklad va kassa — bitta joyda":
    "Заказы, курьеры, склад и касса — в одном месте",
  "Kuryerlardan qabul": "Приём от курьеров",
  "Serverda bosh kuryer bo'limi hali yoqilmagan":
    "На сервере раздел старшего курьера ещё не включён",
  "Bu sayt bosh kuryerlar uchun": "Этот сайт — для старших курьеров",
  "Backend bosh kuryer API'sini chiqargach shu yerdan ishlaysiz.":
    "Когда бэкенд выпустит API старшего курьера, вы будете работать здесь.",
  "Akkauntingizda bosh kuryer roli yo'q. Rolni bosh logist beradi; logistlar logist saytida ishlaydi.":
    "У вашего аккаунта нет роли старшего курьера. Роль выдаёт главный логист; логисты работают на сайте логиста.",
  "Naqd hisobi": "Учёт наличных",
  // ── Bo'lim ──────────────────────────────────────────────────────────────
  "Bosh kuryer": "Старший курьер",
  "Bosh kuryer bo'limlari": "Разделы старшего курьера",
  "Bosh kuryer uchun backend hali chiqmagan":
    "Бэкенд для старшего курьера ещё не выпущен",
  "Bosh kuryer bo'limi backend'ni kutmoqda":
    "Раздел старшего курьера ожидает бэкенд",
  "API chiqishi bilan zakazlar, kuryerlar va kassa shu yerda bo'ladi.":
    "Как только выйдет API, здесь будут заказы, курьеры и касса.",
  "Faqat bosh kuryer uchun": "Только для старшего курьера",
  "Bu bo'lim bosh kuryer roli berilgan akkauntda ochiladi. Rolni bosh logist beradi.":
    "Раздел открывается в аккаунте с ролью старшего курьера. Роль выдаёт главный логист.",
  "Logist bergan zakazlarni o'z kuryerlaringizga taqsimlang":
    "Распределяйте заказы от логиста своим курьерам",
  Zakazlar: "Заказы",
  Kelganlar: "Поступившие",
  Faoliyatda: "В работе",
  "kuryerga berilmagan": "не переданы курьеру",
  "{n} tasi smenada": "{n} на смене",
  "Bugun yakunlandi": "Завершено сегодня",
  "logist tasdiqlagan": "подтверждено логистом",
  "Hammasini avto taqsimlash": "Распределить все автоматически",
  "Taqsimlanadigan zakaz yo'q": "Нет заказов для распределения",
  "{n} ta zakaz kuryerlarga taqsimlandi": "Распределено курьерам: {n}",
  "{n} ta taqsimlandi · {n2} tasi qoldi ({x})":
    "Распределено: {n} · осталось {n2} ({x})",
  "mos kuryer yo'q": "нет подходящего курьера",
  "zona aniqlanmagan": "зона не определена",
  "Avto taqsimlashda xatolik": "Ошибка автораспределения",
  "{x} — yana «Kelganlar» da": "{x} — снова в «Поступивших»",
  "Kuryerdan olishda xatolik": "Ошибка при снятии с курьера",
  "Kelgan zakaz yo'q": "Поступивших заказов нет",
  "Zakaz yo'q": "Заказов нет",
  "Logist zakazni sizga bersa shu yerda paydo bo'ladi.":
    "Когда логист передаст вам заказ, он появится здесь.",
  "Bu ro'yxatda hozircha zakaz yo'q.": "В этом списке пока нет заказов.",
  "{n} ta zakaz · eski birinchi":
    "{n} {n|заказ|заказа|заказов} · сначала старые",
  "Kuryerdan olib, «Kelganlar» ga qaytarish":
    "Снять с курьера и вернуть в «Поступившие»",
  Olish: "Взять",
  Almashtirish: "Заменить",
  "{x} tafsiloti": "{x} — подробно",
  "{x} — jamoangizdan mos kuryer": "{x} — подходящий курьер из вашей команды",
  "— jamoangizdan mos kuryer": "— подходящий курьер из вашей команды",
  "Kuryerga biriktirishda xatolik": "Ошибка назначения курьера",

  "Jamoangizda kuryer yo'q": "В вашей команде нет курьеров",
  "o'chirilgan": "отключена",
  "{x} jamoaga qo'shildi": "{x} добавлен в команду",
  "Kuryerni saqlashda xatolik": "Ошибка сохранения курьера",
  "Kuryerni tahrirlash": "Редактирование курьера",
  "Ism, telefon, zonalar va faollik": "Имя, телефон, зоны и активность",
  "Kuryer sizning jamoangizga qo'shiladi":
    "Курьер будет добавлен в вашу команду",
  "Faol (zakaz oladi)": "Активен (получает заказы)",
  "Zona qo'shish": "Добавить зону",
  "Zonani tahrirlash": "Редактирование зоны",
  "Zona yo'q": "Зон нет",
  "Tumanlarni zonalarga bo'ling — avto taqsimlash zonaga qarab ishlaydi.":
    "Разделите районы на зоны — автораспределение работает по зонам.",
  "Tumanlarni belgilang — avto taqsimlash shunga qarab ishlaydi.":
    "Отметьте районы — по ним работает автораспределение.",
  "Zonasiz tumanlar · {n}:": "Районы без зоны · {n}:",
  "Tumanlar · {n}": "Районы · {n}",
  Nomi: "Название",
  "Zonalarni yuklashda xatolik": "Ошибка загрузки зон",
  "Zonani saqlashda xatolik": "Ошибка сохранения зоны",

  Kassa: "Касса",
  "Kassani yuklashda xatolik": "Ошибка загрузки кассы",
  "hammasi topshirilgan": "всё сдано",
  Topshirish: "Сдать",
  "Pulni topshirishda xatolik": "Ошибка при сдаче денег",
  "Zakazlarni yuklashda xatolik": "Ошибка загрузки заказов",

  // ── Demo rejim ──────────────────────────────────────────────────────────
  Demo: "Демо",
  "Namuna ma'lumot — backendga so'rov ketmaydi":
    "Пример данных — запросы на бэкенд не уходят",
  "Kirish uchun telefon": "Для входа: телефон",
  "va parol": "и пароль",

  // ── Sahifa sarlavhalari (v2, 2026-10-30) ────────────────────────────────
  Sklad: "Склад",
  Moliya: "Финансы",
  "Kelgan zakazlarni kuryerlarga zona bo'yicha taqsimlang":
    "Распределяйте поступившие заказы курьерам по зонам",
  "Kuryer qo'shing, zonaga biriktiring yoki bloklang":
    "Добавляйте курьеров, привязывайте к зоне или блокируйте",
  "Viloyatlaringizni zonalarga bo'ling — zakaz zona kuryeriga tushadi":
    "Разделите свои области на зоны — заказ попадает курьеру зоны",
  "Skladingiz va kuryerlaringiz qo'lidagi mol":
    "Ваш склад и товар на руках у курьеров",
  "Kuryerlardan pulni qabul qiling va har filialga to'liq topshiring":
    "Принимайте деньги у курьеров и сдавайте каждому филиалу полностью",
  "Yetkazilgan mahsulot, manzillar va pul — kuryerlar va filiallar bo'yicha":
    "Доставленный товар, адреса и деньги — по курьерам и филиалам",
  "Internet aloqasi yo'q — ko'rganingiz oxirgi saqlangan holat":
    "Нет интернета — вы видите последнее сохранённое состояние",
  "Profil menyusi": "Меню профиля",
  "Holat bo'yicha filtr": "Фильтр по статусу",
  Chiqish: "Выйти",

  // ── Kuryerlar (§5b) ─────────────────────────────────────────────────────
  "Kuryerga berish": "Передать курьеру",
  "{x} zonadan olindi": "{x} снят с зоны",
  Ishlayapti: "Работают",
  Zonasiz: "Без зоны",
  Bloklangan: "Заблокированы",
  "Ism yoki telefon": "Имя или телефон",
  "Birinchi kuryerni qo'shing va uni zonaga biriktiring — zakazlar unga zona bo'yicha tushadi.":
    "Добавьте первого курьера и привяжите его к зоне — заказы будут приходить ему по зоне.",
  "Qidiruv yoki holat filtrini o'zgartiring.":
    "Измените поиск или фильтр статуса.",
  "{x} blokdan chiqarildi": "{x} разблокирован",
  "{x} bloklansinmi?": "Заблокировать {x}?",
  "Kuryer zonadan olinadi va yangi zakaz olmaydi.":
    "Курьер будет снят с зоны и не будет получать новые заказы.",
  "Keyin blokdan chiqarib, yana zonaga biriktirish mumkin.":
    "Позже можно разблокировать и снова привязать к зоне.",
  Bloklash: "Заблокировать",
  "{x} bloklandi": "{x} заблокирован",
  "telefon yo'q": "нет телефона",
  "Zona tanlang": "Выберите зону",
  Saqlanmoqda: "Сохраняется",
  "Blokdan chiqarish": "Разблокировать",
  "Ism, telefon va zona": "Имя, телефон и зона",
  "Kuryer jamoangizga qo'shiladi va tanlangan zonadan zakaz oladi":
    "Курьер будет добавлен в вашу команду и получит заказы выбранной зоны",
  "Ism familiya": "Имя и фамилия",
  "Avval «Zonalar» bo'limida zona yarating.":
    "Сначала создайте зону в разделе «Зоны».",
  "Hozircha zonasiz": "Пока без зоны",
  "Kuryer ilovasiga kirish uchun parol yaratish":
    "Создать пароль для входа в приложение курьера",

  // ── Zonalar (§5b) ───────────────────────────────────────────────────────
  "Hech qaysi zonada emas · {x}:": "Не входят ни в одну зону · {x}:",
  "Hali zona yo'q": "Зон пока нет",
  "Bu viloyat tuman va shaharlari hali zonaga bo'linmagan — zakaz zona kuryeriga tushmaydi.":
    "Районы и города этой области ещё не разделены на зоны — заказы не попадут курьеру зоны.",
  "Viloyatingiz tuman va shaharlarini zonalarga bo'ling — zakaz manzili qaysi zonada bo'lsa, o'sha zona kuryeriga tushadi.":
    "Разделите районы и города вашей области на зоны — заказ попадает курьеру той зоны, где адрес.",
  "{x} tuman · {x2} kuryer": "{x} р-н · {x2} кур.",
  "Tuman biriktirilmagan": "Районы не привязаны",
  "Zona saqlandi": "Зона сохранена",
  "Yangi zona": "Новая зона",
  "Tuman va shaharlarni belgilang. Boshqa zonadagisini belgilasangiz — shu zonaga o'tadi.":
    "Отметьте районы и города. Если отметить район из другой зоны — он перейдёт в эту.",
  "Zona nomi": "Название зоны",
  "· {x} tasi o'tadi": "· перейдут: {x}",
  "Tuman qidirish": "Поиск района",
  "Viloyat tumanlari yuklanmoqda yoki topilmadi":
    "Районы области загружаются или не найдены",
  "Bunday tuman yo'q": "Такого района нет",
  "Zona ishlayapti": "Зона работает",

  // ── Sklad (§5) ──────────────────────────────────────────────────────────
  "Skladni yuklashda xatolik": "Ошибка загрузки склада",
  "{x} skladi": "Склад «{x}»",
  Skladda: "На складе",
  Kuryerlarda: "У курьеров",
  "Mahsulot turi": "Видов товара",
  "Kam qolgan": "Заканчивается",
  "Kuryerlar ombori": "Склад курьеров",
  "Kuryerlar qo'lidagi mol — kuryer ilovasi yozgan holatda":
    "Товар на руках у курьеров — по данным приложения курьера",
  "Skladlar xaritasi": "Карта складов",
  "Bir rang — bitta sklad. Sizning skladingiz to'liq rangda.":
    "Один цвет — один склад. Ваш склад — насыщенным цветом.",
  "O'zbekiston viloyatlari skladlar bo'yicha": "Области Узбекистана по складам",
  Skladlar: "Склады",
  Sizniki: "Ваш",
  "Hamma filial": "Все филиалы",
  "Skladda mahsulot yo'q": "На складе нет товара",
  "Logist kirim qilgach shu yerda ko'rinadi.":
    "Появится здесь после прихода от логиста.",
  "Filtr yoki qidiruvni o'zgartiring.": "Измените фильтр или поиск.",
  "kam qoldi": "мало",
  "Kuryer qo'shsangiz, uning qo'lidagi mol shu yerda ko'rinadi.":
    "Добавьте курьера — его товар на руках появится здесь.",
  "Qo'lida mol yo'q": "Товара на руках нет",

  // ── Kassa (§6) ──────────────────────────────────────────────────────────
  "Har kuni, 3–4 kunda yoki haftada bir — bir necha kunni birga qabul qilsa bo'ladi":
    "Каждый день, раз в 3–4 дня или раз в неделю — можно принять несколько дней сразу",
  "Kuryer qo'shsangiz, uning yig'gan puli shu yerda ko'rinadi.":
    "Добавьте курьера — собранные им деньги появятся здесь.",
  "bugun yig'gan naqdi": "наличные за сегодня",
  "bugun naqd yo'q": "сегодня наличных нет",
  "Qabul qilingan": "Принято",
  "Qabul qilish": "Принять",
  "topshirish kuni {x}": "сдать {x}",
  "{x} kun kechikdi": "опоздание {x} дн.",
  "muddati o'tdi · {x} kun": "срок прошёл · {x} дн.",
  "Kuryerlarda (bugun)": "У курьеров (сегодня)",
  "hali qabul qilinmagan": "ещё не принято",
  "Filiallarga topshirish kerak": "Нужно сдать филиалам",
  "Filial qabul qilishi kutilmoqda": "Ожидает приёма филиалом",
  "Filiallarga topshirish": "Сдача филиалам",
  "Har filialga alohida, to'liq summa. Odatda har kuni; kechiksa {x} kungacha mumkin.":
    "Каждому филиалу отдельно, полной суммой. Обычно ежедневно; при задержке — до {x} дней.",
  "Topshiriqlar tarixi": "История сдачи",
  "Filial yo'q": "Филиалов нет",
  "Filiallar ochilgach har biriga alohida topshirasiz.":
    "Когда откроются филиалы, будете сдавать каждому отдельно.",
  "asosiy filial": "основной филиал",
  "{x} dan beri": "с {x}",
  "Hali topshiriq yo'q": "Сдач пока нет",
  "Filialga topshirgan pulingiz shu yerda sana bilan ko'rinadi.":
    "Деньги, сданные филиалу, будут видны здесь с датой.",
  "qabul qilindi": "принято",
  "qabul kutilmoqda": "ждёт приёма",
  "{x} — {x2} filialiga topshirildi": "{x} — сдано филиалу «{x2}»",
  "{x} filialiga topshirish": "Сдача филиалу «{x}»",
  "Summa to'liq topshiriladi. Haqingiz undan ushlanmaydi — filial alohida to'laydi.":
    "Сумма сдаётся полностью. Ваше вознаграждение из неё не удерживается — филиал платит отдельно.",
  "{x} dan beri yig'ilgan": "собрано с {x}",
  "Topshirish kuni": "Дата сдачи",
  Topshirdim: "Сдал",
  "Bu filialga topshiriladigan pul yo'q": "Этому филиалу нечего сдавать",

  // ── Moliya va hisobot (§4.5, §7) ────────────────────────────────────────
  "Hisobotni yuklashda xatolik": "Ошибка загрузки отчёта",
  "Bu davrda yetkazilgan zakaz yo'q": "За период нет доставленных заказов",
  "Boshqa kunni yoki kengroq oraliqni tanlang.":
    "Выберите другой день или более широкий период.",
  "Kechani ko'rish": "Показать вчера",
  "{x} dona mahsulot": "{x} шт. товара",
  "hozir kuryerlarda": "сейчас у курьеров",
  Manzillar: "Адреса",
  "haqingiz {x}": "ваше вознаграждение {x}",
  "Kuryerlardagi pul": "Деньги у курьеров",
  "sizga topshirildi {x}": "сдано вам {x}",
  "Filiallar bilan hisob": "Расчёт с филиалами",
  "Haqingiz = manzil soni × {x}. Narx hamma filial uchun bitta; filial haqni alohida to'laydi.":
    "Вознаграждение = число адресов × {x}. Цена одна для всех филиалов; филиал платит отдельно.",
  Haqingiz: "Вознаграждение",
  "Filialga pul": "Деньги филиалу",
  Topshirildi: "Сдано",
  "Har kuryer: yetkazgani, manzili va qo'lidagi pul":
    "По каждому курьеру: доставлено, адреса и деньги на руках",
  Kuryerda: "У курьера",
  Topshirdi: "Сдал",
  "Yetkazilgan mahsulotlar": "Доставленные товары",
  "Mahsulot dopuski filial bo'yicha — har mahsulot bitta filialniki":
    "Доступ к товарам — по филиалам: каждый товар принадлежит одному филиалу",

  // ── Zakazlar: qidiruv, filtr, detal, avto-taqsimlash rejasi ─────────────
  Yetkazilgan: "Доставленные",
  "Raqam, mijoz, telefon, manzil yoki mahsulot":
    "Номер, клиент, телефон, адрес или товар",
  Filtrlar: "Фильтры",
  "Faol filtrlar": "Активные фильтры",
  "{x}: olib tashlash": "{x}: убрать",
  "Hammasini tozalash": "Очистить всё",
  "Hamma zona": "Все зоны",
  "Hamma kuryer": "Все курьеры",
  "Hamma viloyat": "Все области",
  "Hamma tuman": "Все районы",
  "Qidiruv yoki filtrlarni o'zgartiring.": "Измените поиск или фильтры.",
  "Avto taqsimlash": "Автораспределение",
  "{x}: batafsil": "{x}: подробнее",
  Zakaz: "Заказ",
  "Zakazni yuklashda xatolik": "Ошибка загрузки заказа",
  "Zakaz topilmadi": "Заказ не найден",
  "To'lanadi": "К оплате",
  "Tarix backendda hali yo'q": "История на бэкенде пока не доступна",
  "Kuryerni almashtirish": "Заменить курьера",
  "Tarix bo'sh": "История пуста",
  "Zakaz yaratildi": "Заказ создан",
  "Sizga berildi": "Передан вам",
  "Kuryerga berildi": "Передан курьеру",
  "Kuryerdan olindi": "Снят с курьера",
  "Pul qabul qilindi": "Деньги приняты",
  "Pul filialga topshirildi": "Деньги сданы филиалу",
  "Avto taqsimlash rejasi": "План автораспределения",
  // ── Tumanlar (hujjat 51) ──
  Tumanlar: "Районы",
  "Ro'yxat sukut bo'yicha chiqadi. Nomi xato bo'lsa tuzating, keraksizini yashiring, yo'g'ini qo'shing — zonalar, filtr va manzil tuzatishda shu ro'yxat ishlaydi.":
    "Список показан по умолчанию. Исправьте неверное название, скройте лишнее, добавьте недостающее — этот список используется в зонах, фильтрах и исправлении адреса.",
  "{x} ta ko'rinadi · {x2} ta yashirilgan": "Видно: {x} · скрыто: {x2}",
  "{x} ta tuman": "Районов: {x}",
  "Viloyat tumanlari topilmadi — pastdan qo'shing": "Районы области не найдены — добавьте ниже",
  "Tuman zonada turibdi — avval zonadan chiqaring": "Район входит в зону — сначала уберите его из зоны",
  "Tumanni saqlashda xatolik": "Ошибка сохранения района",
  "{x} yashirildi": "{x} скрыт",
  "{x} qaytarildi": "{x} возвращён",
  "Qo'lda qo'shilgan": "Добавлен вручную",
  "Asl nomi:": "Исходное название:",
  "Avval zonadan chiqaring": "Сначала уберите из зоны",
  Yashirish: "Скрыть",
  "Tuman saqlandi": "Район сохранён",
  "Ruscha nomi": "Название на русском",
  "Bo'sh qolsa — o'zbekcha nomi ko'rinadi.": "Если пусто — показывается узбекское название.",
  "Asl nomiga qaytarish": "Вернуть исходное название",
  "Yangi tuman yoki joy": "Новый район или место",
  "Nomi kamida 2 harf bo'lsin": "Название — минимум 2 буквы",
  "Nomi 80 belgidan oshmasin": "Название — не больше 80 символов",
  "Bu viloyatda shu nomli tuman bor": "В этой области уже есть район с таким названием",
  "Kelgan zakazlar yuklanmoqda": "Загружаются поступившие заказы",
  "Server zona va kuryerlarni hisoblayapti": "Сервер рассчитывает зоны и курьеров",
  "Zonalar va kuryerlar": "Зоны и курьеры",
  "Tekshiring: zona yoki kuryer xato bo'lsa — shu yerda almashtiring. Yuborish «Taqsimlash» bilan.":
    "Проверьте: если зона или курьер неверны — замените здесь. Отправка — кнопкой «Распределить».",
  "Rejani tuzishda xatolik": "Ошибка составления плана",
  "Kelgan zakazlar hammasi kuryerlarda.":
    "Все поступившие заказы уже у курьеров.",
  "Zonasi topilmadi · {x}": "Зона не найдена · {x}",
  "Zonani o'zingiz tanlang yoki zakazni chiqarib qo'ying.":
    "Выберите зону сами или исключите заказ.",
  "Zona bo'yicha · {x}": "По зонам · {x}",
  "{x} ta zakaz yuboriladi · {x2} tasi qoladi":
    "Будет отправлено: {x} · останется: {x2}",
  "Yuborilmoqda: {x} / {x2}": "Отправка: {x} / {x2}",
  "Kuryer yo'q": "Нет курьера",
  "Kuryer tanlang": "Выберите курьера",
  "{x}: zona": "{x}: зона",
  "{x}: kuryer": "{x}: курьер",
  Chiqarish: "Исключить",
  Qaytarish: "Вернуть",
  Taqsimlash: "Распределить",
  "{x} ta taqsimlandi · {x2} tasi o'tmadi: {x3}":
    "Распределено: {x} · не прошло: {x2}: {x3}",

  // ── Zonalar: qo'lda kiritilgan joy ──────────────────────────────────────
  "Joyni qo'shishda xatolik": "Ошибка добавления места",
  "Boshqa — o'zim yozaman": "Другое — впишу сам",
  "Ro'yxatda yo'q joy": "Места нет в списке",
  "Tuman, shahar yoki qishloq nomi — saqlangach ro'yxatda turadi.":
    "Название района, города или села — после сохранения появится в списке.",
  "Joy nomi": "Название места",
  "Masalan, Yangiqo'rg'on qishlog'i": "Например, село Янгикурган",
  "{x} qo'shildi": "{x} добавлено",
  "Qo'shish": "Добавить",

  // ── Sklad: faqat o'zi ───────────────────────────────────────────────────
  "Sizga sklad biriktirilmagan": "Вам не назначен склад",
  "Skladni asosiy filialning bosh logisti biriktiradi.":
    "Склад назначает главный логист основного филиала.",
  Qoldiq: "Остаток",
  "{x} skladi viloyatlari": "Области склада «{x}»",
  "Sizga biriktirilgan sklad — hamma viloyatlaringiz uchun bitta.":
    "Назначенный вам склад — один на все ваши области.",
  Viloyatlar: "Области",

  // ── Kassa: kun × filial, filtr va tartib ────────────────────────────────
  "muddati o'tgan": "просрочено",
  "Sana: yangi birinchi": "Дата: сначала новые",
  "Sana: eski birinchi": "Дата: сначала старые",
  "Summa: katta birinchi": "Сумма: сначала большие",
  "Summa: kichik birinchi": "Сумма: сначала меньшие",
  "Kuryer: A–Z": "Курьер: А–Я",
  Tartib: "Сортировка",
  "Kuryerlar pulini yuklashda xatolik": "Ошибка загрузки денег курьеров",
  "Sana yoki filtrlarni o'zgartiring.": "Измените дату или фильтры.",
  "Bu davrda naqd yo'q": "За период наличных нет",
  "Kuryerlar yetkazgan zakazlar puli shu yerda kun bo'yicha ko'rinadi.":
    "Деньги за доставленные заказы видны здесь по дням.",
  "Hamma holat": "Все статусы",
  "{x} ta yozuv · jami {x2}": "Записей: {x} · всего {x2}",
  "qabul qilinmagan {x}": "не принято {x}",
  "· {x} ta zakaz": "· заказов: {x}",

  // ── Backend v2 ulanishi (2026-10-31) ────────────────────────────────────
  "Urinishlar ko'payib ketdi — {x} soniyadan keyin qayta urinib ko'ring":
    "Слишком много попыток — повторите через {x} с",
  "Urinishlar ko'payib ketdi. Birozdan keyin qayta urinib ko'ring.":
    "Слишком много попыток. Повторите чуть позже.",
  "Bu akkaunt bosh kuryer sayti uchun emas — {x} kiring":
    "Этот аккаунт не для сайта старшего курьера — войдите {x}",
  "logist saytidan": "через сайт логиста",
  "CRM saytidan": "через CRM",
  "o'z saytidan": "через свой сайт",
  "kam qabul qilindi": "принято меньше",
  "Har kuni, 3–4 kunda yoki haftada bir — kuryer topshirgan pulni qabul qiling":
    "Ежедневно, раз в 3–4 дня или раз в неделю — принимайте деньги, сданные курьером",
  "Kuryerlardan topshiriq yo'q": "Сдач от курьеров нет",
  "Kuryer ilovadan pul topshirsa shu yerda kun bo'yicha ko'rinadi.":
    "Когда курьер сдаст деньги в приложении, они появятся здесь по дням.",
  "{x} ta yozuv": "Записей: {x}",
  "qabul {x}": "принято {x}",
  "{x} · {x2} qabul qilindi": "{x} · принято {x2}",
  "Pulni qabul qilish": "Приём денег",
  "· {x} · e'lon {x2}": "· {x} · заявлено {x2}",
  "Kam bo'lsa farq kuryerda qarz bo'lib qoladi.":
    "Если меньше — разница останется долгом курьера.",
  "E'londan farq {x}": "Разница с заявленным {x}",
  "Qabul qildim": "Принял",
  "kamomad bilan qabul qilindi": "принято с недостачей",
  "Topshiriladigan pul yo'q": "Нечего сдавать",
  "Kuryerlardan pul qabul qilganingizdan keyin u filiallar bo'yicha shu yerda ko'rinadi.":
    "После приёма денег от курьеров они появятся здесь по филиалам.",
  "{x} dan beri topshirilmagan": "не сдано с {x}",
  Taqsimlanmagan: "Нераспределённые",
  "davrda qabul qilindi {x} · topshirildi {x2}":
    "принято за период {x} · сдано {x2}",
  "davrda qabul qilindi {x}": "принято за период {x}",
  Filialsiz: "Без филиала",
  "· kamomad {x}": "· недостача {x}",
  "{x} topshirildi — filial qabul qiladi": "{x} сдано — филиал примет",
  "Filialga topshirish": "Сдача филиалу",
  "Pul bir nechta filialniki — qaysi filialga topshirayotganingizni tanlang":
    "Деньги нескольких филиалов — выберите, какому филиалу сдаёте",
  "Qoldiqdan farq {x} — filial qabul qilganda ko'radi.":
    "Разница с остатком {x} — филиал увидит при приёме.",
  "· qidiruv yuklanganlar ichida — pastdan yana yuklang":
    "· поиск среди загруженных — подгрузите ещё внизу",
  "Haqingiz = manzil soni × bitta umumiy narx; filial uni alohida to'laydi. «Topshirish kerak» — joriy qoldiq, davrga bog'liq emas.":
    "Вознаграждение = число адресов × единая цена; филиал платит его отдельно. «Нужно сдать» — текущий остаток, не зависит от периода.",
  "Topshirish kerak": "Нужно сдать",
  "Sana — logist yakunlagan kun; «Jarayonda» — kuryer yakunlagan, logist hali tasdiqlamagan":
    "Дата — день завершения логистом; «В процессе» — курьер завершил, логист ещё не подтвердил",
  "Skladingiz viloyatlari": "Области вашего склада",
  Skladingiz: "Ваш склад",
  "Sklad ma'lumoti backendda hali chiqmagan — viloyatlar profilingizdan":
    "Данные склада на бэкенде пока нет — области из вашего профиля",
  "Sklad qoldig'i hali ochilmagan": "Остаток склада пока не открыт",
  "Backend bosh kuryerga hozircha faqat kuryerlar omborini beradi.":
    "Бэкенд пока отдаёт старшему курьеру только склады курьеров.",
  "Qidiruvni o'zgartiring.": "Измените поиск.",
  "Kuryerlaringizda mol yo'q": "У ваших курьеров нет товара",
  "Kuryer skladdan mol olsa, u shu yerda ko'rinadi.":
    "Когда курьер возьмёт товар со склада, он появится здесь.",

  // ── V-javoblari ulanishi (2026-10-31) ───────────────────────────────────
  "· {x} · kutilgan {x}": "· {x} · ожидается {x}",
  "Kutilgandan farq {x}": "Разница с ожидаемым {x}",
  "Naqd hisobi — kunma-kun, e'lon qilinmagan kunlar ham":
    "Учёт наличных — по дням, включая незаявленные дни",
  "Kuryer naqdga yetkazgan zakazlar kunma-kun shu yerda ko'rinadi.":
    "Заказы, доставленные курьером за наличные, видны здесь по дням.",
  "Hammasini qabul qilish · {x}": "Принять всё · {x}",
  "e'lon qilingan": "заявлено",
  "zonada kuryer yo'q": "в зоне нет курьера",
  "zonada smenadagi kuryer yo'q": "в зоне нет курьера на смене",
  "kuryerlarda {x}": "у курьеров {x}",
  "«Kuryerda» — hozir qo'lidagi pul; «Topshirdi» — davrda sizga topshirgani":
    "«У курьера» — деньги на руках сейчас; «Сдал» — сдано вам за период",
  "Bu viloyat sizga biriktirilmagan — joyni faqat o'z viloyatingizga qo'sha olasiz":
    "Эта область вам не назначена — место можно добавить только в своей области",
  "Tarixni yuklashda xatolik": "Ошибка загрузки истории",

  // ── Dopusk, manzilni tuzatish, logistga qaytarish, formalar (2026-10-31) ──
  "Bu bo'lim sizga ochilmagan": "Этот раздел вам не открыт",
  "Dopuskni asosiy filialning bosh logisti beradi.": "Доступ выдаёт старший логист основного филиала.",
  "Pul qabul qilish va topshirish dopuski yo'q — kassani faqat ko'rasiz. Dopuskni bosh logist beradi.":
    "Нет доступа к приёму и сдаче денег — кассу вы только просматриваете. Доступ выдаёт старший логист.",
  "Bu amal backendda hali yo'q — backend kutilmoqda": "Этого действия на бэкенде пока нет — ждём бэкенд",
  "Bu tuman sizning hududingizda emas — logistga qaytaring": "Этот район вне вашей зоны ответственности — верните логисту",
  "Manzilni tuzatish": "Исправить адрес",
  "Logistga qaytarish": "Вернуть логисту",
  "Manzil o'zgardi": "Адрес изменён",
  "Manzil o'zgardi · {x}": "Адрес изменён · {x}",
  "Logistga qaytarildi": "Возвращён логисту",
  "{x} — manzil tuzatildi": "{x} — адрес исправлен",
  "{x} — logistga qaytarildi": "{x} — возвращён логисту",
  "Manzilni saqlashda xatolik": "Ошибка сохранения адреса",
  "Logistga qaytarishda xatolik": "Ошибка возврата логисту",
  "· o'z viloyatlaringiz va zonalaringiz ichida. Boshqa joy bo'lsa — logistga qaytaring.":
    "· в пределах ваших областей и зон. Если место другое — верните логисту.",
  "· zakaz sizdan va kuryerdan olinadi, logist qayta taqsimlaydi.":
    "· заказ снимается с вас и курьера, логист распределит заново.",
  "Tuman yoki shahar": "Район или город",
  "Tanlang": "Выберите",
  "Ko'cha, uy": "Улица, дом",
  "Mo'ljal": "Ориентир",
  "Ixtiyoriy — kuryerga yo'l ko'rsatadi": "Необязательно — подскажет курьеру дорогу",
  "Ixtiyoriy — logist ko'radi": "Необязательно — увидит логист",
  "«Boshqa sabab» uchun izoh majburiy": "Для «Другой причины» комментарий обязателен",
  "Sababni tanlang": "Выберите причину",
  "Mijoz xato aytgan": "Клиент назвал неверно",
  "Mijoz ko'chib o'tgan": "Клиент переехал",
  "Manzil boshqa viloyatda": "Адрес в другой области",
  "Manzil topilmadi": "Адрес не найден",
  "Mijoz javob bermayapti": "Клиент не отвечает",
  // ── TZ 25: manzil o'zgarishi xatolari va holatlari ───────────────────
  "Zakaz endi sizda emas": "Заказ больше не у вас",
  "Zakaz endi sizda emas — ro'yxat yangilandi": "Заказ больше не у вас — список обновлён",
  "U logistga qaytarilgan yoki boshqa bosh kuryerga o'tgan.": "Его вернули логисту или передали другому старшему курьеру.",
  "Zakaz yopilgan (yetkazilgan yoki bekor qilingan) — o'zgartirib bo'lmaydi":
    "Заказ закрыт (доставлен или отменён) — изменить нельзя",
  "Maydonlarni tekshiring": "Проверьте поля",
  "Sotgan filial": "Филиал продажи",
  "Tuman tanlansa zakaz viloyati ham shunga o'tadi": "При выборе района область заказа тоже сменится",
  "Kuryer yangi zonada emas — zakazdan olindi va «Kelganlar» ga qaytdi":
    "Курьер не в новой зоне — снят с заказа, заказ вернулся во «Входящие»",
  "Javob kelmadi — taqsimlangan bo'lishi mumkin. Ro'yxatni tekshiring, keyin qayta oching":
    "Ответ не пришёл — распределение могло пройти. Проверьте список, затем откройте снова",
  "Mo'ljal:": "Ориентир:",
  "Ism kamida 2 harf bo'lsin": "Имя — минимум 2 буквы",
  "Telefon 9 yoki 12 raqam bo'lsin": "Телефон — 9 или 12 цифр",
  "Zona nomi kamida 2 harf bo'lsin": "Название зоны — минимум 2 буквы",
  "Joy nomi kamida 2 harf bo'lsin": "Название места — минимум 2 буквы",
  "Sanalgan summani kiriting": "Введите пересчитанную сумму",
  "Summa noldan katta bo'lsin": "Сумма должна быть больше нуля",
  // ── Reytinglar (`ILOVA_HOLAT…` §7.1, 2026-11-02) ──────────────────────
  Reytinglar: "Рейтинги",
  "Mijozlar kuryerlaringizga qo'ygan baholar — jamlanma, kuryerlar va izohlar":
    "Оценки клиентов вашим курьерам — сводка, курьеры и комментарии",
  "O'rtacha baho, {n} ta baho": "Средняя оценка, {n} {n|оценка|оценки|оценок}",
  "{n} ta baho": "{n} {n|оценка|оценки|оценок}",
  "Izohli va izohsiz": "С комментарием и без",
  "Izohi bor": "С комментарием",
  Izohsiz: "Без комментария",
  "Reytinglar sizga ochilmagan": "Рейтинги вам не открыты",
  "Reytinglar backend'ni kutmoqda": "Рейтинги ожидают бэкенд",
  "Server bu bo'limni chiqarishi bilan baholar shu yerda ko'rinadi.":
    "Как только сервер выпустит раздел, оценки появятся здесь.",
  "Reytinglarni yuklashda xatolik": "Ошибка загрузки рейтингов",
  "Bu filtr bo'yicha baho yo'q": "По этому фильтру оценок нет",
  "Sana, yulduz yoki kuryer filtrini o'zgartiring.": "Измените фильтр по дате, звёздам или курьеру.",
  "Hali baho yo'q": "Оценок пока нет",
  "Mijoz yetkazilgan zakazdan keyin kuryerni ilovada baholaydi — baholar shu yerda chiqadi.":
    "Клиент оценивает курьера в приложении после доставки — оценки появятся здесь.",
  Yulduz: "Звёзды",
  "O'rtacha baho": "Средняя оценка",
  "baho yo'q": "оценок нет",
  "1–5 yulduz": "1–5 звёзд",
  "Baholar soni": "Количество оценок",
  Izohli: "С комментарием",
  "Past baholar": "Низкие оценки",
  "Yulduz taqsimoti": "Распределение звёзд",
  Baholar: "Оценки",
  "Mijoz ismi ko'rsatilmaydi — nizo bo'lsa zakaz raqami orqali topiladi.":
    "Имя клиента не показывается — при споре заказ находится по номеру.",
  "Bu sahifada baho yo'q": "На этой странице оценок нет",
  Reyting: "Рейтинг",
  "Kuryerlar bo'yicha": "По курьерам",
  "O'rtacha": "Средняя",
  "{n} yulduz": "{n} {n|звезда|звезды|звёзд}",
  "Oldingi sahifa": "Предыдущая страница",
  "Keyingi sahifa": "Следующая страница",
  // ── Moliya: viloyat narxi (`MOLIYA_R_F` §R) ────────────────────────────
  "Moliya sizga ochilmagan": "Финансы вам не открыты",
  "to'liq emas": "неполное",
  "Haqingiz = Σ (viloyatdagi manzil soni × o'sha kungi viloyat narxi); filial uni alohida to'laydi. «Topshirish kerak» — joriy qoldiq, davrga bog'liq emas.":
    "Ваше вознаграждение = Σ (адресов в области × цена области на тот день); филиал выплачивает его отдельно. «Нужно сдать» — текущий остаток, не зависит от периода.",
  "Ba'zi viloyatlarda manzil narxi belgilanmagan": "В некоторых областях цена адреса не установлена",
  "Bu viloyatlardagi manzillar haqqa qo'shilmagan — narxni bosh logist qo'yadi.":
    "Адреса в этих областях не вошли в вознаграждение — цену устанавливает главный логист.",
  "Viloyatlar bo'yicha haq": "Вознаграждение по областям",
  "Narx viloyat bo'yicha; davr ichida o'zgargan bo'lsa haq har kun o'sha kungi narxda hisoblangan.":
    "Цена — по области; если она менялась в периоде, каждый день считается по цене того дня.",
  "Noma'lum (viloyat belgilanmagan)": "Неизвестно (область не указана)",
  "narx yo'q": "цены нет",
  // ── Sklad: biriktirish (`SKLAD_S_BLOK` §10) ───────────────────────────
  "Sklad biriktirilmagan": "Склад не назначен",
  "Sizga hali sklad biriktirilmagan. Bosh logistga murojaat qiling.":
    "Вам ещё не назначен склад. Обратитесь к главному логисту.",
  "Skladdagi bosh kuryerlar": "Старшие курьеры склада",
  "Sklad sizga ochilmagan": "Склад вам не открыт",
  "Skladni ko'rish dopuskini asosiy filialning bosh logisti beradi.":
    "Доступ к просмотру склада выдаёт главный логист основного филиала.",
  "Beriladi": "Выдаётся",
  "Berildi {x} / {x}": "Выдано {x} / {x}",
  "Berish": "Выдать",
  "Bu amalga ruxsat yo'q — faqat o'z skladingiz va kuryerlaringiz": "Нет доступа — только ваш склад и ваши курьеры",
  "Hammasi 0 — rad eting.": "Всё 0 — лучше отклоните.",
  "Hammasini qabul qilish": "Принять всё",
  "Hozir qoldiq yetmayapti — keyinroq qayta urinib ko'ring": "Сейчас не хватает остатка — попробуйте позже",
  "Hujjatni saqlab bo'lmadi": "Не удалось сохранить документ",
  "Kirim so'rovlari": "Запросы на выдачу",
  "Kirim so'rovlarini yuklashda xatolik": "Ошибка загрузки запросов на выдачу",
  "Kuryer ilovadan kirim so'rasa, shu yerda chiqadi.": "Когда курьер запросит товар в приложении, запрос появится здесь.",
  "Kuryer qo'lida mol yo'q.": "У курьера нет товара.",
  "Kuryerdan qabul": "Принять от курьера",
  "Kuryerdan skladga — kuryerda kamayadi, sklad ko'payadi.": "От курьера на склад — у курьера уменьшается, на складе увеличивается.",
  "Kuryerlar ilovadan so'ragan mol — tasdiqlang yoki sabab bilan rad eting": "Товар, запрошенный курьерами в приложении — подтвердите или отклоните с причиной",
  "Kutilayotgan so'rov yo'q": "Ожидающих запросов нет",
  "Ortga": "Назад",
  "Qabul": "Принять",
  "Qisman tasdiqlash": "Подтвердить частично",
  "Qoldiq yetmaydi": "Не хватает остатка",
  "Qoldiq yetmaydi: {x}": "Не хватает остатка: {x}",
  "Rad etilgan": "Отклонённые",
  "Rad etish sababi (majburiy)": "Причина отказа (обязательно)",
  "Rad etish sababi": "Причина отказа",
  "Sanaganda chiqqan sonni yozing — kuryer qoldig'i shunga tenglashadi.": "Введите посчитанное количество — остаток курьера станет равен ему.",
  "Sanaldi": "Посчитано",
  "Saqlab bo'lmadi": "Не удалось сохранить",
  "Sklad ombori topilmadi — bosh logistga murojaat qiling.": "Склад не найден — обратитесь к главному логисту.",
  "Skladda berish uchun mol yo'q.": "На складе нет товара для выдачи.",
  // «Tuzatish» — hamma mahsulot (egasi, 2026-11-19): kuryerda yo'qlari alohida guruhda.
  "Tuzatish uchun mahsulot yo'q — sklad qoldig'i bo'sh.": "Нет товаров для корректировки — остаток склада пуст.",
  "Kuryerda yo'q mahsulotlar": "Товары, которых нет у курьера",
  "Skladdan kuryerga — sklad kamayadi, kuryerda ko'payadi.": "Со склада курьеру — на складе уменьшается, у курьера увеличивается.",
  "So'rov holati": "Статус запроса",
  "So'rov rad etildi": "Запрос отклонён",
  "So'rov tasdiqlandi — mol kuryerga o'tdi": "Запрос подтверждён — товар передан курьеру",
  "So'rov yo'q": "Запросов нет",
  "Son mavjud qoldiqdan oshmasin.": "Количество не должно превышать остаток.",
  "Ba'zi qatorda bordan ko'p — saqlanadi, qoldiq minusga tushadi.": "В некоторых строках больше, чем есть — сохранится, остаток уйдёт в минус.",
  "{x} qoldig'i {x} bo'ldi": "Остаток {x} стал {x}",
  "Qoldiq minusga tushdi — sanab, tuzatish bilan to'g'rilang.": "Остаток ушёл в минус — пересчитайте и исправьте корректировкой.",
  "Tuzatish": "Корректировка",
  "so'raldi": "запрошено",
  "{x} mahsulot so'ralgan": "запрошено товаров: {x}",
  "{x} xil mahsulot": "товаров: {x}",
  "{x} karobka": "{x} кор.",
  karobka: "кор.",
  "{x} saqlandi": "{x}: сохранено",
  // Karobka/dona (hujjat 44)
  "{x}: karobka": "{x}: коробки",
  "{x}: dona": "{x}: штуки",
  "{x} kar.": "{x} кор.",
  "{x} kar. {x} dona": "{x} кор. {x} шт.",
  // Hujjat 72: dona nomi serverdan («flakon», «quti»…).
  "{n} kar. {n2} {x}": "{n} кор. {n2} {x}",
  "· 1 kar. = {x} dona": "· 1 кор. = {x} шт.",
  // Hujjat 84: donada yuritiladigan, skladda hali karobkada turgan mahsulot — kiritish donada, yuborish butun karobka.
  "Karobkada turgan mahsulotda son butun karobkaga teng bo'lsin.":
    "Для товара, который хранится в коробках, количество должно составлять целое число коробок.",
  // Hujjat 77: zakaz qatori birligi — «1 karobka (3 dona)», sovg'ada «1 dona».
  "{n} {x} ({n2} dona)": "{n} {x} ({n2} шт.)",
  "{n} flakon": "{n} {n|флакон|флакона|флаконов}",
  "So'ralgandan ko'p — ko'pi bilan {x} {x}": "Больше запрошенного — не более {x} {x}",
  "Belgilangan qatorlardagi sonni tuzating": "Исправьте количество в отмеченных строках",
  "Bu so'rov bo'yicha qaror allaqachon qabul qilingan": "По этому запросу решение уже принято",
  "Kuryerda: {x}": "У курьера: {x}",
  "Skladda: {x}": "На складе: {x}",
  "Qisman": "Частично",
  // ── Filtrlar, saqlangan filtrlar, kuryerlardagi pul (2026-11-14) ─────────
  "«{x}» o'chirildi": "«{x}» удалён",
  "«{x}» saqlandi": "«{x}» сохранён",
  "Saqlanganlar": "Сохранённые",
  "Saqlangan filtrlar": "Сохранённые фильтры",
  "Hali yo'q. Filtrlarni tanlang va «Joriy filtrni saqlash» bilan nom bering.":
    "Пока нет. Выберите фильтры и задайте имя через «Сохранить текущий фильтр».",
  "Joriy filtrni saqlash": "Сохранить текущий фильтр",
  "Joy qolmadi — keraksiz filtrlarni o'chiring": "Нет места — удалите ненужные фильтры",
  "Filtrni saqlash": "Сохранить фильтр",
  "Tanlangan filtrlar shu nom bilan saqlanadi va keyin bir bosishda qaytadi.":
    "Выбранные фильтры сохранятся под этим именем и вернутся в один клик.",
  "Masalan, Namangan · kremlar": "Например, Наманган · кремы",
  "Nom kiriting": "Введите имя",
  "Nom {x} belgidan oshmasin": "Имя не длиннее {x} символов",
  "Bunday nomli filtr bor": "Фильтр с таким именем уже есть",
  "Avval filtr tanlang": "Сначала выберите фильтр",
  "Ko'pi bilan {x} ta filtr saqlanadi": "Можно сохранить не больше {x} фильтров",
  "Tanlov darhol qo'llanadi va saqlanib qoladi — saytdan chiqib kirsangiz ham.":
    "Выбор применяется сразу и сохраняется — даже если выйти и снова войти.",
  "Summa (mijoz to'laydi)": "Сумма (платит клиент)",
  "Joy va jamoa": "Место и команда",
  "Ko'rsatish": "Показать",
  "Hamma mahsulot": "Все товары",
  "Mos kelish": "Совпадение",
  "Biri bor": "Есть любой",
  "Hammasi bor": "Есть все",
  "Tanlovni tozalash": "Сбросить выбор",
  "Kelgan vaqti: eski birinchi": "Время поступления: сначала старые",
  // ── Tuman avto aniqlash (60-javob) ───────────────────────────────────
  "{x} — tuman qo'yildi": "{x} — район указан",
  "Tuman mos kelmadi — to'g'risini tanlang": "Район не совпал — выберите правильный",
  "Tuman aniqlanmadi — tanlang": "Район не определён — выберите",
  Boshqasi: "Другой",
  "Tumanni tanlash": "Выбрать район",
  "Tuman manzil matnidan avtomatik aniqlangan": "Район определён автоматически по тексту адреса",
  "Sana (yetkazilgan kuni)": "Дата (день доставки)",
  "Sana (sizga kelgan kuni)": "Дата (день поступления к вам)",
  "Tuman holati": "Статус района",
  // Summa oralig'i maydonlari (Filtrlar paneli).
  dan: "от",
  gacha: "до",
  "Tuman mos kelmadi": "Район не совпал",
  "Tuman aniqlanmadi": "Район не определён",
  "Zonasi yo'q": "Без зоны",
  "Tuman avto aniqlangan": "Район определён автоматически",
  "Kelgan vaqti: yangi birinchi": "Время поступления: сначала новые",
  "· faqat birinchi 2 000 ta ichidan — sana bilan toraytiring": "· только среди первых 2 000 — сузьте по дате",
  "Bir martada ko'pi bilan {x} kun — boshlanish surildi.": "За раз не больше {x} дн. — начало сдвинуто.",
  "Qabul qilinmagan: {x} · {x} kun": "Не принято: {x} · {x} дн.",
  "Bu davrda hammasi qabul qilingan": "За этот период всё принято",
  "qabul qilinmagan": "не принято",
  "Qabul qilinmagan hamma pul — e'lon qilinmagani va kechikkani ham (oxirgi {x} kun). {x} kundan oshgani — muddati o'tgan.":
    "Все непринятые деньги — в том числе не заявленные и просроченные (последние {x} дн.). Старше {x} дн. — просрочено.",
  "Kuryerlardagi pulni yuklashda xatolik": "Ошибка загрузки денег у курьеров",
  "Kuryerlarda qabul qilinmagan pul yo'q": "У курьеров нет непринятых денег",
  "Kuryer naqdga yetkazgan zakaz puli shu yerda ko'rinadi — qabul qilguningizcha turadi.":
    "Деньги за заказы, доставленные курьером за наличные, видны здесь — до тех пор, пока вы их не примете.",
  "{x} kun · {x}": "{x} дн. · {x}",
  "· e'lon qilgan {x}": "· заявил {x}",
  "· hali e'lon qilmagan": "· ещё не заявил",
  "Server jami {x}, kunlar yig'indisi {x} — tekshirish kerak": "Итог сервера {x}, сумма по дням {x} — нужно проверить",
  "Ko'rish va qabul qilish": "Посмотреть и принять",
  "Kunma-kun ko'rish": "Посмотреть по дням",
  "Kuryerlarda (qabul qilinmagan)": "У курьеров (не принято)",
  "muddati o'tgan {x}": "просрочено {x}",
  "shundan qarz {x}": "из них долг {x}",
  "Kuryer ilovasida ko'rinmaydi — pulni kuryerdan o'zingiz so'rab oling":
    "В приложении курьера не видно — попросите деньги у курьера сами",
  "hammasi, filtrsiz": "всё, без фильтра",
  "Oxirgi 31 kun": "Последние 31 день",
  "Bu davrda topshiriq yo'q": "За этот период сдач нет",
  "Boshqa sanani tanlang.": "Выберите другую дату.",
  // Kassa: yetkazilgan pul to'lov turi bo'yicha (hujjat 79 §6); «Naqd», «Karta» — orders.ts da.
  "Yetkazilgan zakazlar puli": "Деньги за доставленные заказы",
  "Mahsulot qidirish": "Поиск товара",
  "Mahsulotlarni yuklab bo'lmadi": "Не удалось загрузить товары",
  "Mahsulotlarni yuklashda xatolik": "Ошибка загрузки товаров",
  "{x} ta mahsulot": "{x} {x|товар|товара|товаров}",
  "Filtrlarni yuklashda xatolik": "Ошибка загрузки фильтров",
  "Filtrlarni saqlashda xatolik": "Ошибка сохранения фильтров",
  "{x} kun": "{x} дн.",
  "kamomad {x}": "недостача {x}",
  "Qabul qilinmagan pul yo'q": "Непринятых денег нет",
  "Kuryerning hamma naqd puli qabul qilingan.": "Все наличные курьера приняты.",
  "Oxirgi {x} kun ko'rsatilmoqda — server eski qarzni hali bermayapti.": "Показаны последние {x} дн. — сервер пока не отдаёт старый долг.",
  "Qabul qilinmagan hamma pul — e'lon qilinmagani va kechikkani ham. {x} kundan oshgani — muddati o'tgan.": "Все непринятые деньги — в том числе не заявленные и просроченные. Старше {x} дн. — просрочено.",
  "Qabul qilinmagan pul — oxirgi {x} kun. {x} kundan oshgani — muddati o'tgan.": "Непринятые деньги — последние {x} дн. Старше {x} дн. — просрочено.",
  "e'lon qilgan {x}": "заявил {x}",
  "hali e'lon qilmagan": "ещё не заявил",
  "Kamomad (kuryer zimmasida): {x}": "Недостача (за курьером): {x}",
  "Qabul qilinmagan": "Не принято",
  "Muddati o'tgan": "Просрочено",
  "Tarix": "История",
  "Bu kun allaqachon qabul qilingan — ro'yxat yangilandi": "Этот день уже принят — список обновлён",
  "Oraliqda allaqachon qabul qilingan kun bor — ro'yxat yangilandi, kunma-kun qabul qiling": "В периоде есть уже принятый день — список обновлён, принимайте по дням",
  "{x}: kunma-kun ko'rish": "{x}: посмотреть по дням",
  // ── Login va parol (hujjat 67) ──
  "{x}: nusxalash": "{x}: копировать",
  Nusxalandi: "Скопировано",
  "Login va parol": "Логин и пароль",
  "{x}: login va parol": "{x}: логин и пароль",
  "Saytga kirish ma'lumotlaringiz": "Данные для входа на сайт",
  "Login va parolni yuklashda xatolik": "Ошибка загрузки логина и пароля",
  "Loginni kiriting": "Введите логин",
  "Login va parol saqlandi": "Логин и пароль сохранены",
  "Login va parolni saqlashda xatolik": "Ошибка сохранения логина и пароля",
  Login: "Логин",
  "Loginni nusxalash": "Скопировать логин",
  "Login nusxalandi": "Логин скопирован",
  "Parol noma'lum — yangisini qo'ying": "Пароль неизвестен — задайте новый",
  "Kamida 6 belgi. O'zgartirmasangiz bo'sh qoldiring.": "Минимум 6 символов. Не меняете — оставьте пустым.",
  "Bu kuryer jamoangizda emas": "Этот курьер не в вашей команде",
  "· kuryer ilovasiga kirish": "· вход в приложение курьера",
  "Yangi parol qo'yildi": "Новый пароль задан",
  "Akkaunt ochildi": "Аккаунт открыт",
  "Parol qo'yishda xatolik": "Ошибка установки пароля",
  "Ilova akkaunti yo'q": "Нет аккаунта в приложении",
  "Ilovaga kirmagan": "Не входил в приложение",
  "Kamida 6 belgi. Bo'sh qoldirsangiz — server o'zi yasaydi.": "Минимум 6 символов. Оставите пустым — сервер создаст сам.",
  "Parolni o'zgartirish": "Сменить пароль",
  "Akkaunt ochish": "Открыть аккаунт",
  "Parol o'zgartirilsinmi?": "Сменить пароль?",
  "Yangi parolni kuryerga ayting — u ilovaga shu parol bilan qayta kiradi.": "Сообщите новый пароль курьеру — он заново войдёт в приложение с ним.",
  "Kuryer ilovadan chiqariladi": "Курьер будет выведен из приложения",
  "Parol o'zgarmaydi — kuryer shu parol bilan qayta kira oladi.": "Пароль не меняется — курьер сможет войти снова с ним же.",
  "Parol kamida {x} belgi bo'lsin": "Пароль — минимум {x} символов",
  // 80-javob §5: yetkazilgan zakazlar soni, topshirishda naqd/karta.
  "Yetkazilgan zakazlar puli · {x} ta": "Деньги за доставленные заказы · {x} шт.",
  "· naqd {x} · karta {x}": "· наличные {x} · карта {x}",
  "Summadan oshmasin": "Не больше суммы",
  "Shundan kartaga, so'm": "Из них на карту, сум",
  "Ixtiyoriy — qolgani naqd": "Необязательно — остальное наличными",
  "Naqd: {x}": "Наличные: {x}",
  // ── Kuryerlar ombori — jadval (egasi so'rovi 2026-11-18) ────────────────
  Omborim: "Мой склад",
  "{n} ta katakda qoldiq minus — «Tuzatish» kerak": "Ячеек с минусовым остатком: {n} — нужна «Корректировка»",
  "{x}: berish": "{x}: выдать",
  "{x}: qabul": "{x}: принять",
  "{x}: tuzatish": "{x}: корректировка",
  "Kuryer natijasi rad etildi — yana yo'lda": "Результат курьера отклонён — снова в пути",
  // Zakaz detali — qo'shimcha manzillar (2026-11-26).
  "Qo'shimcha manzil · {x} ta": "Дополнительные адреса · {x} шт.",
  // Ekrandagi zakazlar Excel'da — ro'yxat filtri bilan (hujjat 149 → 213).
  "Ekrandagi ro'yxat — shu filtrlar bilan, hamma sahifa, tumanlar bo'yicha":
    "Список на экране — с этими фильтрами, все страницы, по районам",
  "Filtrga mos zakaz yo'q": "Нет заказов по фильтру",
  "Kuryerda yo'ldagi zakaz yo'q": "У курьера нет заказов в пути",
  // Yo'ldagi zakazlar PDF da — Telegram'ga ulashish (egasi, 2026-12-07).
  "Telegramga yuborish": "Отправить в Telegram",
  "PDF — telefon yoki kompyuterning «Ulashish» oynasi orqali Telegram'ga":
    "PDF — через окно «Поделиться» телефона или компьютера в Telegram",
  "PDF tayyor — yuborish uchun yana bosing": "PDF готов — нажмите ещё раз, чтобы отправить",
  "Bu brauzerda ulashish yo'q — PDF yuklab olindi, Telegram'da biriktiring":
    "В этом браузере нельзя поделиться — PDF скачан, прикрепите его в Telegram",
  "PDF serverda hali yoqilmagan": "PDF на сервере ещё не включён",
  "PDF faylini tayyorlab bo'lmadi": "Не удалось подготовить PDF",
  "PDF ni ulashib bo'lmadi": "Не удалось поделиться PDF",
};
