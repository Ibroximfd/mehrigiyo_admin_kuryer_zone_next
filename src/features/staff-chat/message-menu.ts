import { NO_CHAT_MENU } from "@/lib/chat-message-menu";
import type { ChatMessageMenu } from "@/lib/chat-message-menu";

import { canDeleteStaffMessage, canEditStaffMessage, isLocalStaffMessage } from "./types";
import type { StaffMessage } from "./types";

/** Xonada qaysi amallar bor: reaksiya va yo'naltirish (faqat logist lichkalari orasida, 185 §3.7a). */
export type MessageMenuContext = { reactions: boolean; forward: boolean; now?: number };

/**
 * Xabar menyusi — «…» va o'ng tugma uchun bitta (egasi, 2026-12-11 §16a;
 * umumiy model `@/lib/chat-message-menu`, logist va CRM bilan bir tartibda).
 * Bosh kuryerda qadash, sevimlilar va «shu yerdan o'qilmagan» yo'q. Yuborilayotgan,
 * o'chirilgan va tizim xabarida amal yo'q — avvalgidek.
 */
export function messageMenu(message: StaffMessage, context: MessageMenuContext): ChatMessageMenu {
  if (message.kind === "system" || message.isDeleted || isLocalStaffMessage(message)) return NO_CHAT_MENU;
  return {
    ...NO_CHAT_MENU,
    reactions: context.reactions,
    reply: true,
    copy: message.text.trim().length > 0,
    forward: context.forward,
    edit: canEditStaffMessage(message, context.now),
    delete: canDeleteStaffMessage(message),
  };
}
