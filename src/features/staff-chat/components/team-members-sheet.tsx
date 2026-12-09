"use client";

import { SearchX, UsersRound, WifiOff } from "lucide-react";
import { useMemo, useState } from "react";

import { InitialsAvatar } from "@/components/kit/initials-avatar";
import { SearchInput } from "@/components/kit/search-input";
import { EmptyView, ErrorView } from "@/components/kit/state-views";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

import { staffChatErrorMessage } from "../error-hints";
import { memberKey, memberStatusText, searchTeamMembers } from "../team";
import type { TeamMember } from "../team";
import { useTeamMembers } from "../use-team-chat";
import { WithOnlineDot } from "./peer-presence";

/**
 * Kuryerlar guruhi a'zolari (hujjat 228): bosh kuryer va kuryerlar, ism yoki
 * telefon bo'yicha qidiruv. Lichka tugmasi yo'q — bosh kuryer va kuryer faqat
 * guruhda yozishadi (`can_message: false`). Ro'yxat varaq ochilganda yuklanadi.
 */
export function TeamMembersSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [search, setSearch] = useState("");
  const query = useTeamMembers(open);
  const online = useOnlineStatus();
  const members = useMemo(() => query.data ?? [], [query.data]);
  const visible = useMemo(() => searchTeamMembers(members, search), [members, search]);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setSearch("");
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-sm">
        <div className="border-line border-b px-5 py-4 pr-12">
          <SheetTitle className="text-ink text-lg2 font-bold">Guruh a&apos;zolari</SheetTitle>
          <SheetDescription className="text-ink-muted mt-0.5 text-dense">
            Bu chatni faqat siz va kuryerlaringiz ko&apos;radi
          </SheetDescription>
        </div>

        {members.length > 0 ? (
          <div className="border-line border-b p-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Ism yoki telefon" autoFocusShortcut={false} />
          </div>
        ) : null}

        {!online ? (
          <p role="status" className="bg-warn-soft text-warn flex items-center gap-2 px-4 py-2 text-meta font-medium">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            Internet yo&apos;q — ro&apos;yxat oxirgi yuklangan holatda
          </p>
        ) : null}

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          {query.data === undefined ? (
            query.isError ? (
              <ErrorView
                message={staffChatErrorMessage(query.error, "A'zolarni yuklab bo'lmadi")}
                onRetry={() => void query.refetch()}
              />
            ) : (
              <div className="space-y-1 p-3" aria-hidden>
                {[0, 1, 2, 3, 4].map((index) => (
                  <div key={index} className="flex items-center gap-3 p-2">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-2/3 rounded" />
                      <Skeleton className="h-3 w-1/3 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : members.length === 0 ? (
            <EmptyView Icon={UsersRound} title="Guruhda hali hech kim yo'q" />
          ) : visible.length === 0 ? (
            <EmptyView
              Icon={SearchX}
              title="Hech kim topilmadi"
              description="Ism yoki telefon raqamini boshqacha yozib ko'ring."
              action={
                <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                  Qidiruvni tozalash
                </Button>
              }
            />
          ) : (
            <ul aria-label="Guruh a'zolari" aria-busy={query.isFetching} className="space-y-0.5 p-2">
              {visible.map((member) => (
                <MemberRow key={memberKey(member)} member={member} />
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function MemberRow({ member }: { member: TeamMember }) {
  const status = memberStatusText(member);
  const phone = formatPhone(member.phone);
  return (
    <li className="flex items-center gap-3 rounded-xl px-2.5 py-2">
      <WithOnlineDot online={member.online}>
        <InitialsAvatar name={member.fullName} personId={member.id} src={member.avatarUrl} size="md" />
      </WithOnlineDot>
      <span className="min-w-0 flex-1">
        <span className="text-ink block truncate text-dense font-semibold" data-no-translit>
          {member.fullName || phone}
        </span>
        <span className="text-ink-muted block truncate text-meta">
          <span>{member.roleLabel}</span>
          {status ? (
            <>
              {" · "}
              <span className={cn(member.online && "text-ok")}>{status}</span>
            </>
          ) : null}
        </span>
      </span>
      {phone ? (
        <span className="text-ink-muted tabular shrink-0 text-meta" data-no-translit>
          {phone}
        </span>
      ) : null}
    </li>
  );
}
