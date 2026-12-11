import { QueryClient } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { queryKeys } from "@/lib/query-keys";

import { clearChannelUnread } from "./cache";
import { TeamChannelSlot } from "./components/team-channel-row";
import { mapTeamMembers, memberStatusText, searchTeamMembers } from "./team";
import { isTeamChannel, mapStaffChannel, mapStaffMessage, staffRoleLabel } from "./types";

/** Hujjat 228 (2026-12-10) — kuryerlar guruhi bosh kuryer saytida. */

const TEAM = {
  ...mapStaffChannel({
    id: 12,
    kind: "team",
    title: "Kuryerlar va bosh kuryer",
    unread_count: 3,
    last_message: { text: "Yo'ldaman", by: "Ali Valiyev", at: "2026-12-10T08:00:00Z" },
    me: { muted: false },
  }),
};

describe("228: guruh kanali", () => {
  it("`team` — guruh; son, oxirgi xabar va yozgan odam o'qiladi", () => {
    expect(isTeamChannel(TEAM)).toBe(true);
    expect(isTeamChannel({ kind: "direct" })).toBe(false);
    expect(TEAM.unread).toBe(3);
    expect(TEAM.lastMessage).toEqual({
      id: null,
      text: "Yo'ldaman",
      by: "Ali Valiyev",
      at: "2026-12-10T08:00:00Z",
      deleted: false,
    });
  });

  it("guruhda o'qilgach son nolga tushadi, boshqa kanalniki tegilmaydi", () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.staffChatTeam, TEAM);
    clearChannelUnread(client, 99);
    expect(client.getQueryData(queryKeys.staffChatTeam)).toMatchObject({ unread: 3 });
    clearChannelUnread(client, 12);
    expect(client.getQueryData(queryKeys.staffChatTeam)).toMatchObject({ unread: 0 });
  });

  it("kuryer xabari — boshqaniki, «Kuryer» yorlig'i bilan", () => {
    const message = mapStaffMessage({
      id: 5,
      channel_id: 12,
      text: "Salom",
      is_mine: false,
      sender: { id: 7, kind: "courier", full_name: "Ali Valiyev", role: "courier" },
    });
    expect(message.isMine).toBe(false);
    expect(message.sender).toMatchObject({ kind: "courier", fullName: "Ali Valiyev" });
    expect(staffRoleLabel("courier")).toBe("Kuryer");
  });
});

describe("228: a'zolar", () => {
  const members = mapTeamMembers([
    { id: 3, kind: "staff", full_name: "Zoirjon Aliyev", role_label: "Bosh kuryer", can_message: false },
    { id: 1, kind: "courier", full_name: "Ali Valiyev", phone: "+998901112233", on_shift: true, can_message: false },
    { id: 1, kind: "courier", full_name: "Takror" },
    { kind: "courier", full_name: "Id siz" },
  ]);

  it("server tartibida, takrorsiz", () => {
    expect(members.map((member) => [member.kind, member.id, member.roleLabel])).toEqual([
      ["staff", 3, "Bosh kuryer"],
      ["courier", 1, "Kuryer"],
    ]);
    expect(members.map(memberStatusText)).toEqual([null, "smenada"]);
  });

  it("qidiruv: ism yoki telefon", () => {
    expect(searchTeamMembers(members, "zoir").map((member) => member.id)).toEqual([3]);
    expect(searchTeamMembers(members, "901112233").map((member) => member.id)).toEqual([1]);
    expect(searchTeamMembers(members, "yo'q odam")).toEqual([]);
    expect(searchTeamMembers(members, " ")).toHaveLength(2);
  });
});

describe("228: ro'yxat tepasidagi qator", () => {
  const render = (state: "loading" | "ready" | "error" | "hidden", channel: typeof TEAM | null) =>
    renderToStaticMarkup(
      createElement(TeamChannelSlot, { channel, state, active: false, onSelect: () => undefined, onRetry: () => undefined }),
    );

  it("guruh yo'q serverda (403/404) hech narsa chizilmaydi", () => {
    expect(render("hidden", null)).toBe("");
  });

  it("qator: nomi, oxirgi xabar, o'qilmagan son", () => {
    const html = render("ready", TEAM);
    expect(html).toContain("Kuryerlar va bosh kuryer");
    expect(html).toContain("Ali Valiyev: ");
    expect(html).toContain(">3<");
  });

  it("xato — qayta urinish", () => {
    expect(render("error", null)).toContain("Qayta urinish");
  });
});
