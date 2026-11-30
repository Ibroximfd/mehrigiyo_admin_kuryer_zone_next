/**
 * Qator va kartani faollashtirish qoidasi (egasi) — logist (2026-11-26) va bosh
 * kuryer (2026-11-30) saytida bir xil, Bitrix/Google Sheet kabi:
 *   • bir marta bosish — qator faqat **belgilanadi** (ajralib turadi);
 *   • ikki marta bosish yoki Enter — **ichiga kiriladi** (zakaz, ro'yxat);
 *   • Probel — belgilash (klaviatura).
 * Ichidagi tugma, havola, katakcha, maydon va `data-no-activate` belgili
 * joy (telefon raqami — ikki bosishda raqam butunligicha belgilansin) o'z
 * ishini qiladi, qatorni faollashtirmaydi.
 */
export const ACTIVATION_IGNORE =
  "a,button,input,textarea,select,label,summary,[role='checkbox'],[role='button'],[role='menuitem'],[role='tab'],[role='switch'],[contenteditable='true'],[data-no-activate]";

/**
 * Bosilgan joy qator ICHIDAGI interaktiv elementdami. Qatorning o'zi (masalan
 * sudraladigan kartaning `role="button"` i) hisoblanmaydi — yuqoriga faqat
 * `container` gacha qaraladi.
 */
/** DOM elementining shu yerda kerak bo'lgan qismi (testda soxta tugun bilan ham ishlaydi). */
type DomNode = { matches: (selector: string) => boolean; parentElement: DomNode | null };

function asNode(target: unknown): DomNode | null {
  return typeof (target as DomNode | null)?.matches === "function" ? (target as DomNode) : null;
}

export function isInsideInteractive(target: EventTarget | null, container: unknown): boolean {
  let node = asNode(target);
  while (node && node !== container) {
    if (node.matches(ACTIVATION_IGNORE)) return true;
    node = node.parentElement;
  }
  return false;
}

export type ActivationKey = "open" | "select" | null;

/** Klaviatura: Enter — ochish, Probel — belgilash; boshqasi — `null`. */
export function activationKey(key: string): ActivationKey {
  if (key === "Enter") return "open";
  if (key === " " || key === "Spacebar") return "select";
  return null;
}
