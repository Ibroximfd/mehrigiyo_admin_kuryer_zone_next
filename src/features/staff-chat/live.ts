/**
 * Hozir ekranda ochiq lichka — soket shu kanalga `subscribe` qiladi (185 §3.4),
 * real vaqt esa ochiq kanalning sonini oshirmaydi. React tashqarisidagi kichik
 * holat: soket ilgagi va xona bir-birini bilmaydi, ikkalasi shu yerda uchrashadi.
 */

type Listener = (channelId: number | null, previous: number | null) => void;

let openChannelId: number | null = null;
const listeners = new Set<Listener>();

export function getOpenChannelId(): number | null {
  return openChannelId;
}

export function setOpenChannelId(channelId: number | null): void {
  if (channelId === openChannelId) return;
  const previous = openChannelId;
  openChannelId = channelId;
  for (const listener of listeners) listener(channelId, previous);
}

export function onOpenChannelChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Xabar ko'rinib turibdimi: kanal ochiq va tab oldinda. */
export function isViewingChannel(channelId: number): boolean {
  if (openChannelId !== channelId) return false;
  return typeof document === "undefined" || document.visibilityState !== "hidden";
}

/** Ochiq soketga buyruq (`typing`); soket yo'q yoki yopiq — jim o'tadi. */
let commandSender: ((data: unknown) => void) | null = null;

export function setChatCommandSender(sender: ((data: unknown) => void) | null): void {
  commandSender = sender;
}

export function sendChatCommand(data: unknown): void {
  commandSender?.(data);
}
