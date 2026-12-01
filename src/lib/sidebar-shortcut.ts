/**
 * Yon menyuni yig'ish/ochish qisqartmasi — Ctrl+B (macOS'da ⌘B ham).
 *
 * Xodimlar asosan rus tartibida yozadi: unda `event.key` «и» bo'ladi, shuning
 * uchun harf lotin bo'lmasa jismoniy tugmaga (`code`) qaraladi. Lotin
 * tartibida (Dvorak ham) — bosilgan harfning o'ziga.
 */
export type ShortcutKeyEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "repeat"
>;

const LATIN_LETTER = /^[a-z]$/;

export function isSidebarToggleShortcut(event: ShortcutKeyEvent): boolean {
  // Aynan bitta modifikator: Ctrl yoki ⌘. Alt/Shift qo'shilsa — boshqa buyruq
  // (Windows'da AltGr ham Ctrl+Alt bo'lib keladi).
  if (event.ctrlKey === event.metaKey || event.altKey || event.shiftKey) return false;
  // Tugma bosib turilganda menyu ochilib-yopilib lipillamasin.
  if (event.repeat) return false;

  const key = event.key.toLowerCase();
  return LATIN_LETTER.test(key) ? key === "b" : event.code === "KeyB";
}
