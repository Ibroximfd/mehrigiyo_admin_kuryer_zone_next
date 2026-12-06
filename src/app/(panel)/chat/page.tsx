"use client";

import { ChiefGate } from "@/features/chief/components/chief-gate";
import { ChatScreen } from "@/features/staff-chat/components/chat-screen";

/**
 * Logistlar bilan chat (hujjat 179 §F.2, backend javobi 185). Sahifa butun
 * balandlikni egallaydi: ro'yxat va lenta o'z ichida suriladi, yozish maydoni
 * doim pastda (telefonda — pastki panel ustida).
 */
export default function ChatPage() {
  return (
    <div className="bottom-bottom-nav absolute inset-x-0 top-0 md:bottom-0">
      <ChiefGate>{() => <ChatScreen />}</ChiefGate>
    </div>
  );
}
