import type { Dictionary } from "../matcher";

/**
 * Zakazlarni belgilab berish/almashtirish/olish va tuman zonasi o'zgarganda
 * eski zakazlarni yangi kuryerga o'tkazish (egasi, 2026-11-30).
 */
export const SELECTION: Dictionary = {
  // ── Belgilanganlar paneli ──
  "Belgilangan zakazlar": "Отмеченные заказы",
  "{x} ta tanlandi": "Выбрано: {x}",
  "hammasini ({x})": "все ({x})",
  "Almashtirish ({x})": "Сменить ({x})",
  "Olish ({x})": "Забрать ({x})",
  "Olinmoqda… {x}/{x2}": "Забираем… {x}/{x2}",
  "{x} tasiga amal yo'q": "Без действия: {x}",
  "Yetkazilgan, yopilgan yoki kuryer yakunlagan zakazga amal tegmaydi":
    "Действие не затрагивает доставленные, закрытые или завершённые курьером заказы",
  "{x} ta zakazni kuryerdan olasizmi?": "Забрать у курьеров заказы: {x}?",
  "Zakazlar yana «Kelganlar» ga qaytadi, keyin boshqa kuryerga berasiz.":
    "Заказы вернутся в «Поступившие», затем передадите другому курьеру.",
  "Kuryerlar bu zakazlarni ilovada ko'rmay qoladi.": "Курьеры перестанут видеть эти заказы в приложении.",
  "Kuryerdan olish": "Забрать у курьера",
  // ── Belgilanganlarni berish oynasi ──
  "Almashtirish · {x} ta zakaz": "Сменить курьера · заказов: {x}",
  "Belgilangan zakazlar tanlangan kuryerga o'tadi, kuryerga push boradi.":
    "Отмеченные заказы перейдут выбранному курьеру, он получит уведомление.",
  "Berilmoqda… {x}/{x2}": "Передаём… {x}/{x2}",
  "Hammasi allaqachon shu kuryerda": "Все уже у этого курьера",
  "{x} tasi allaqachon shu kuryerda": "Уже у этого курьера: {x}",
  "{x} ta zakaz kuryerdan olindi": "Забрано у курьеров: {x}",
  "Yana «Kelganlar» da": "Снова в «Поступивших»",
  "{x} ta zakaz o'tmadi": "Не передано: {x}",
  // ── Sabablar (`bulk-reassign/`, 147-javob B1) ──
  "Kuryerga berib bo'lmadi": "Не удалось передать курьеру",
  "Zakaz yopilgan — endi yo'lda emas": "Заказ закрыт — уже не в пути",
  "Kuryer yakunlagan («qaytaraman» yoki «yetkazdim»)": "Курьер завершил («верну» или «доставил»)",
  "Shu amal hali bajarilmoqda — birozdan keyin ro'yxatni yangilang":
    "Это действие ещё выполняется — обновите список чуть позже",
  // ── Lenta va belgi (147-javob B4, B6) ──
  "Kuryer almashtirildi": "Курьер сменён",
  "Tuman boshqa zonaga o'tgan": "Район перешёл в другую зону",
  // ── Tuman zonasi o'zgarganda ──
  "Eski zakazlar ham yangi kuryerga o'tsinmi?": "Передать новому курьеру и старые заказы?",
  "Zona saqlandi. Qo'shilgan tumanlarning yetkazilmagan zakazlari eski kuryerda qolgan bo'lishi mumkin.":
    "Зона сохранена. Недоставленные заказы добавленных районов могли остаться у прежнего курьера.",
  "Eski zakazlarni tekshirib bo'lmadi": "Не удалось проверить старые заказы",
  "Qo'shilgan tumanlardagi eski zakazlar tekshirilmoqda…": "Проверяем старые заказы добавленных районов…",
  "{x} ta ochiq zakaz boshqa kuryerda turibdi": "Открытых заказов у другого курьера: {x}",
  "Tumanlar: ": "Районы: ",
  "{x} ta": "{x} шт.",
  "{x} tasini kuryer yakunlagan («qaytaraman» yoki «yetkazdim») — ular o'tkazilmaydi, kerak bo'lsa tekshiruvdan keyin qo'lda almashtirasiz.":
    "{x} завершены курьером («верну» или «доставил») — они не передаются, при необходимости смените вручную после проверки.",
  "Zakaz juda ko'p — faqat birinchi 1000 tasi ko'rildi.": "Заказов слишком много — проверены только первые 1000.",
  "Zonada kuryer yo'q — kimga berilsin?": "В зоне нет курьера — кому передать?",
  "Kimga o'tkazilsin?": "Кому передать?",
  "O'tkazilmoqda… {x}/{x2}": "Передаём… {x}/{x2}",
  "Kerak emas": "Не нужно",
  Tushunarli: "Понятно",
  "{x} ta zakazni o'tkazish": "Передать заказы: {x}",
};
