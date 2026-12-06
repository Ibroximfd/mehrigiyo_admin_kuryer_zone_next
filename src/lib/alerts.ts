/**
 * Ish stoli signallari — shoshilinch zakaz uchun (hujjat 123 §4). Bosh kuryer
 * boshqa tabda yoki boshqa sahifada bo'lsa ham sezishi kerak. Ikki usul birga:
 *   1. tab sarlavhasida belgi — `Shoshilinch: 2 · Mehrigiyo Bosh kuryer`;
 *   2. brauzer bildirishnomasi (ruxsat berilgan bo'lsa).
 * Ovozli signal yo'q — egasi qarori (2026-12-06), faqat bannerda ko'rinadi.
 */

const BASE_TITLE = "Mehrigiyo Bosh kuryer";

/** Sarlavha — brauzer interfeysi (DOM tarjimoni tegmaydi), shuning uchun matn tashqaridan keladi. */
export function setTitleAlert(text: string | null) {
  if (typeof document === "undefined") return;
  const next = text ? `${text} · ${BASE_TITLE}` : BASE_TITLE;
  if (document.title !== next) document.title = next;
}

// ─────────────────────────────────────────────────────────────────────────────
// Brauzer bildirishnomasi
// ─────────────────────────────────────────────────────────────────────────────

/** Ruxsat so'rash — faqat foydalanuvchi bosganida (brauzer talabi); rad etilgan bo'lsa qayta so'ralmaydi. */
export function requestNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "default") return;
  try {
    void Notification.requestPermission();
  } catch {
    // Eski Safari `requestPermission` ni promise'siz beradi — bildirishnomasiz ham ishlaydi.
  }
}

/** Sahifa ko'rinmayotganda ma'noli — chaqiruvchi `document.hidden` ni tekshiradi. */
export function showNotification({
  title,
  body,
  tag,
  onClick,
}: {
  title: string;
  body: string;
  /** Bir xil `tag` li bildirishnomalar ustma-ust to'planmaydi. */
  tag?: string;
  onClick?: () => void;
}) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    const notification = new Notification(title, { body, tag, icon: "/favicon.png", badge: "/favicon.png" });
    notification.onclick = () => {
      window.focus();
      notification.close();
      onClick?.();
    };
  } catch {
    // Ba'zi brauzerlar (Android Chrome) Service Worker'siz `new Notification` ni rad etadi.
  }
}
