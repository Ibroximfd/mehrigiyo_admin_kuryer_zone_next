/**
 * Xabar amallari menyusi — «…» tugmasi (DropdownMenu) va o'ng tugma
 * (ContextMenu) uchun BITTA ro'yxat (egasi, 2026-12-11 §16a). Xodimlar chati
 * ham, kuryer chati ham shu modeldan chizadi — ko'rinish va tartib bir xil.
 *
 * Bu modul sof: qaysi band ko'rinishini chat o'zi hal qiladi (`ChatMessageMenu`),
 * bu yerda faqat tartib, yorliq va xususiyat.
 */

/**
 * Xabar ustidagi amallar. Tartib — menyudagidek: reaksiyalar qatori,
 * Javob berish, Nusxa olish, Yo'naltirish, Qadash, Sevimlilar,
 * Shu yerdan o'qilmagan, Tahrirlash, O'chirish.
 */
export type ChatMessageMenu = {
  /** Reaksiyalar qatori va tezkor «Reaksiya qo'yish» tugmasi. */
  reactions: boolean;
  reply: boolean;
  copy: boolean;
  forward: boolean;
  pin: "pin" | "unpin" | null;
  favorite: "add" | "remove" | null;
  unreadFrom: boolean;
  edit: boolean;
  delete: boolean;
};

export const NO_CHAT_MENU: ChatMessageMenu = {
  reactions: false,
  reply: false,
  copy: false,
  forward: false,
  pin: null,
  favorite: null,
  unreadFrom: false,
  edit: false,
  delete: false,
};

/** «…» menyusida kamida bitta band bormi (reaksiyalar qatori ham band). */
export function hasMenuItems(menu: ChatMessageMenu): boolean {
  return (
    menu.reactions ||
    menu.reply ||
    menu.copy ||
    menu.forward ||
    menu.pin !== null ||
    menu.favorite !== null ||
    menu.unreadFrom ||
    menu.edit ||
    menu.delete
  );
}

export type MessageMenuAction =
  | "reply"
  | "copy"
  | "forward"
  | "pin"
  | "unpin"
  | "favoriteAdd"
  | "favoriteRemove"
  | "unreadFrom"
  | "edit"
  | "delete";

export type MessageMenuEntry = {
  action: MessageMenuAction;
  label: string;
  /** O'ngdagi kulrang izoh (`Ctrl+C`, «o'z xabari»); yo'q — `null`. */
  hint: string | null;
  destructive: boolean;
  /**
   * Amal menyu YOPILGANDAN keyin bajariladi — u oyna ochadi (tasdiq,
   * yo'naltirish) va fokus menyudan oynaga to'g'ri o'tishi kerak.
   */
  deferred: boolean;
};

/** Menyu bandlari — ko'rinadiganlari, tartib bilan (reaksiyalar qatori alohida). */
export function messageMenuEntries(menu: ChatMessageMenu, mine: boolean): MessageMenuEntry[] {
  const own = mine ? "o'z xabari" : null;
  const entries: MessageMenuEntry[] = [];
  const add = (action: MessageMenuAction, label: string, extra: Partial<MessageMenuEntry> = {}) =>
    entries.push({ action, label, hint: null, destructive: false, deferred: false, ...extra });

  if (menu.reply) add("reply", "Javob berish");
  if (menu.copy) add("copy", "Nusxa olish", { hint: "Ctrl+C" });
  if (menu.forward) add("forward", "Yo'naltirish", { deferred: true });
  if (menu.pin === "pin") add("pin", "Qadash");
  if (menu.pin === "unpin") add("unpin", "Qadashni olib tashlash");
  if (menu.favorite === "add") add("favoriteAdd", "Sevimlilarga qo'shish");
  if (menu.favorite === "remove") add("favoriteRemove", "Sevimlilardan olish");
  if (menu.unreadFrom) add("unreadFrom", "Shu yerdan o'qilmagan");
  if (menu.edit) add("edit", "Tahrirlash", { hint: own });
  if (menu.delete) add("delete", "O'chirish", { hint: own, destructive: true, deferred: true });
  return entries;
}
