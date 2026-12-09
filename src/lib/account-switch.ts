/*
 * Akkaunt almashishi (hujjat 229; CRM bilan bir xil qoida, egasi 2026-12-04).
 *
 * Login sahifasi `?from=` bilan CHIQQAN xodimning manzilini — filtrlari bilan
 * birga — eslab qolardi va keyin kim kirsa, o'sha yerga tushardi: bosh kuryer A ning
 * filtri B ning akkauntiga yozilib qolardi. Endi `?from=` faqat sessiyasi
 * uzilgan O'SHA xodim qaytganda ishlaydi; boshqa har qanday holatda — bosh
 * sahifa, u yerda har kimning o'z filtri tiklanadi.
 */

const OWNER_KEY = "mehrigiyo-chief-session-owner";

const HOME = "/";

/**
 * Sessiyasi uzilgan (token eskirgan) xodim — qaytsa, qolgan sahifasiga
 * tushadi. `null` — o'zi chiqdi yoki boshqa sabab: hech kimga qaytish yo'q.
 */
export function rememberSessionOwner(userId: string | null): void {
  try {
    if (userId) window.localStorage.setItem(OWNER_KEY, userId);
    else window.localStorage.removeItem(OWNER_KEY);
  } catch {
    // Xotira yopiq — qaytish yo'q, xodim bosh sahifaga tushadi.
  }
}

export function readSessionOwner(): string | null {
  try {
    return window.localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

/** Kirgandan keyin qayerga: qolgan sahifa (faqat o'zi qaytsa) yoki bosh sahifa. */
export function landingPath({
  from,
  userId,
  owner,
}: {
  from: string | null;
  userId: string;
  owner: string | null;
}): string {
  // `//boshqa.sayt` — tashqi manzil; faqat o'z saytimiz ichida qaytamiz.
  if (!from || !from.startsWith("/") || from.startsWith("//")) return HOME;
  return owner === userId ? from : HOME;
}

export type CrossTabAction = "none" | "sign-out" | "reload";

/**
 * Boshqa oynada sessiya o'zgardi (bitta brauzer — bitta `localStorage`).
 * Bu oyna eski akkaunt ekranini ko'rsatib, so'rovlarni (filtrlarni ham) yangi
 * akkaunt nomidan yuborib qolmasin:
 *   • boshqa oynada chiqildi — bu oyna ham chiqadi;
 *   • boshqa akkauntga kirildi — bu oyna yangilanib, o'sha akkauntni oladi;
 *   • o'sha xodimning tokeni yangilandi — hech narsa.
 */
export function crossTabAction(
  current: { status: string; userId: string | null },
  storedUserId: string | null,
): CrossTabAction {
  if (current.status === "authenticated") {
    if (storedUserId === null) return "sign-out";
    return storedUserId === current.userId ? "none" : "reload";
  }
  if (current.status === "unauthenticated" && storedUserId !== null) return "reload";
  return "none";
}
