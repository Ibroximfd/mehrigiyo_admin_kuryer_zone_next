"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, SearchX, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { forwardStaffMessage } from "../api";
import { peerScopeText } from "../chief-chat";
import type { ChatPeer } from "../chief-chat";
import { staffChatErrorMessage } from "../error-hints";
import { refreshChatCounts } from "../realtime";
import type { StaffMessage } from "../types";

/** Bir so'rovda ko'pi bilan shuncha chat (logist saytidagidek). */
const FORWARD_LIMIT = 20;

/**
 * «Yo'naltirish» (185 §3.7a): juftlik xabari faqat boshqa logist bilan
 * lichkaga — yozishmasi bor (lichkasi ochilgan) logistlar ro'yxati, shu
 * suhbatdan tashqari. Server rad etsa (`forward_not_allowed`) — sababi aytiladi.
 */
export function ForwardDialog({
  message,
  peers,
  onClose,
}: {
  message: StaffMessage | null;
  peers: readonly ChatPeer[];
  onClose: () => void;
}) {
  return (
    <Dialog open={message !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-11/12 w-full flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg"
      >
        <header className="flex items-center gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-ink text-title font-bold">Yo&apos;naltirish</DialogTitle>
            <DialogDescription className="text-ink-muted mt-0.5 truncate text-dense">
              Faqat logist va bosh kuryer chatlariga — yozishma shaxsiy
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="Yopish" className="size-11 shrink-0 rounded-lg">
              <X className="size-4.5" />
            </Button>
          </DialogClose>
        </header>
        {message ? <ForwardBody key={message.id} message={message} peers={peers} onDone={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ForwardBody({
  message,
  peers,
  onDone,
}: {
  message: StaffMessage;
  peers: readonly ChatPeer[];
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<number[]>([]);
  const targets = peers.filter((peer) => peer.channel !== null && peer.channel.id !== message.channelId);

  const forward = useMutation({
    mutationFn: () => forwardStaffMessage(message.id, selected),
    onSuccess: () => {
      toast.success("Xabar yo'naltirildi");
      refreshChatCounts(queryClient);
      onDone();
    },
    onError: (error) => toast.error(staffChatErrorMessage(error, "Xabarni yo'naltirishda xatolik")),
  });

  const toggle = (channelId: number) =>
    setSelected((current) =>
      current.includes(channelId)
        ? current.filter((id) => id !== channelId)
        : current.length >= FORWARD_LIMIT
          ? current
          : [...current, channelId],
    );

  return (
    <>
      <div className="border-line border-b" />
      {targets.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-10 text-center">
          <span className="bg-subtle rounded-2xl p-3.5">
            <SearchX className="text-ink-faint size-7" />
          </span>
          <p className="text-ink text-lg2 mt-4 font-semibold">Yo&apos;naltirish uchun chat yo&apos;q</p>
          <p className="text-ink-muted mt-1 max-w-sm text-body text-balance">
            Boshqa logist bilan yozishma ochilgach, xabarni unga yuborish mumkin bo&apos;ladi.
          </p>
        </div>
      ) : (
        <ul className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 py-2">
          {targets.map((peer) => {
            const channelId = peer.channel?.id ?? 0;
            const checked = selected.includes(channelId);
            const scope = peerScopeText(peer);
            return (
              <li key={`${peer.kind}:${peer.peerId}`}>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 transition-colors",
                    checked ? "bg-brand-soft" : "hover:bg-subtle",
                  )}
                >
                  <Checkbox checked={checked} onCheckedChange={() => toggle(channelId)} aria-label={peer.fullName} />
                  <InitialsAvatar name={peer.fullName} personId={peer.peerId} src={peer.avatarUrl} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="text-ink block truncate text-body font-semibold" data-no-translit>
                      {peer.fullName || peer.roleLabel}
                    </span>
                    {scope ? (
                      <span className="text-ink-faint block truncate text-meta" data-no-translit>
                        {scope}
                      </span>
                    ) : null}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <footer className="border-line flex items-center gap-3 border-t px-5 py-3">
        <span className="text-ink-muted flex min-w-0 flex-1 items-center gap-1.5 text-dense">
          <Users className="size-4 shrink-0" aria-hidden />
          {selected.length > 0 ? `${selected.length} ta chat tanlandi` : "Chatni tanlang"}
        </span>
        <Button disabled={selected.length === 0 || forward.isPending} onClick={() => forward.mutate()}>
          {forward.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
          Yuborish
        </Button>
      </footer>
    </>
  );
}
