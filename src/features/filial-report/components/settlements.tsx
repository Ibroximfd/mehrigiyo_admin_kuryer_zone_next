import { Landmark, Route } from "lucide-react";

import { Panel } from "@/components/kit/panel";
import { EmptyView } from "@/components/kit/state-views";
import { SumLine } from "@/components/kit/sum-line";
import { dayTitle } from "@/lib/iso-day";

import { carryInNote, chainStartLabel, hubCardView, moneyText, settlementsView } from "../display";
import { shownFilialName } from "../names";
import type { FilialNames } from "../names";
import type { FilialReport, HubSettlement } from "../types";
import { debtTerms } from "./filial-figures";

/**
 * Pul zanjirlari (187 §3, hujjat 206 §2): har LOGISTIKA bilan alohida zanjir —
 * logist Kassasidagi shu bosh kuryer qatori bilan aynan bir xil. Faqat o'qish:
 * «Oldim»ni o'sha logistika logisti yozadi. Eski server — yagona hub bloki.
 * Hamma son serverdan; Jami qatori yo'q (server zanjirlar jamisini bermaydi).
 */
export function SettlementsBlock({ report, names }: { report: FilialReport; names: FilialNames }) {
  const view = settlementsView(report);
  if (!view) return null;
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-ink text-lg2 font-semibold">{view.perLogistics ? "Logistikalar bo'yicha pul" : "Hub filiallar puli"}</h2>
        <p className="text-ink-muted mt-0.5 text-meta">
          {view.perLogistics
            ? "Har logistika bilan alohida pul zanjiri — o'sha logist Kassasidagi qatoringiz bilan bir xil. Pulni o'sha logistga topshirasiz, «Oldim»ni logist yozadi."
            : "Logist Kassasidagi qatoringiz bilan bir xil. Pulni logistga topshirasiz, «Oldim»ni logist yozadi."}
        </p>
      </div>
      {view.items.length === 0 ? (
        <EmptyView
          Icon={Route}
          title="Logistikalar bilan pul zanjiri yo'q"
          description="Bu davrda hech bir logistika zakazini yetkazmagansiz yoki zanjir hali boshlanmagan."
          className="border-line bg-surface rounded-2xl border"
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {view.items.map((hub, index) => (
            <SettlementPanel key={hub.logistics?.id ?? `hub-${index}`} hub={hub} report={report} names={names} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Bitta zanjir kartasi: logistika, filiallari va qarz hisobi. */
function SettlementPanel({ hub, report, names }: { hub: HubSettlement; report: FilialReport; names: FilialNames }) {
  const members = report.filials
    .filter((card) => hub.filialIds.includes(card.filial.id))
    .map((card) => shownFilialName(names, card.filial).name);
  return (
    <Panel className="gap-4 p-4 sm:p-5">
      {hub.logistics || members.length > 0 ? (
        <header className="flex flex-col gap-1">
          {hub.logistics ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h3 className="text-ink text-title min-w-0 break-words" data-no-translit>
                {hub.logistics.name}
              </h3>
              <ChainStartBadge hub={hub} />
            </div>
          ) : null}
          {members.length > 0 ? (
            <p className="text-ink-muted flex flex-wrap items-center gap-1.5 text-meta">
              <Landmark aria-hidden className="text-ink-faint size-4" />
              <span>Filiallar:</span>
              <span className="text-ink" data-no-translit>
                {members.join(", ")}
              </span>
            </p>
          ) : null}
        </header>
      ) : null}
      <SettlementSums hub={hub} />
    </Panel>
  );
}

export function ChainStartBadge({ hub }: { hub: HubSettlement }) {
  if (!hub.chainStart) return null;
  return <span className="bg-warn-soft text-warn rounded-full px-2.5 py-0.5 text-meta font-medium">{chainStartLabel(hub.chainStart)}</span>;
}

/** Zanjir hisobi va izohlari — Filiallar sahifasida ham, filial ichida ham bir xil. */
export function SettlementSums({ hub }: { hub: HubSettlement }) {
  const cardView = hubCardView(hub);
  // Eski server: karta qatori yo'q — «sotuv ichida» shu yerda aytiladi.
  const legacyCardHint = !cardView.card && !cardView.deducted && hub.cardInDue === true ? "karta sotuv ichida" : null;
  const carryIn = carryInNote(hub.cutoverCarryIn);
  const since = hub.chainSince ?? hub.since;
  return (
    <div className="flex flex-col gap-3">
      <SumLine terms={debtTerms(hub, legacyCardHint)} />
      <div className="text-ink-faint flex flex-col gap-1 text-meta">
        {/* 206 §1: egasi qo'ygan zanjir boshi izohi — o'zbekcha emas bo'lishi mumkin, tarjima qilinmaydi. */}
        {hub.chainStart?.note ? (
          <p>
            {"Izoh: "}
            <span data-no-translit>{hub.chainStart.note}</span>
          </p>
        ) : null}
        {carryIn ? <p className="text-warn font-medium">{carryIn}</p> : null}
        {/* 192 §3.5: karta qatorlari logist Kassasi bilan bir xil; kesim kuni — `card_included_from`. */}
        {cardView.card ? (
          <p>
            {"Karta (bosh kuryer yozgan): "}
            <span className="tabular">{moneyText(cardView.card.value)}</span>
            {` — ${cardView.card.note}`}
          </p>
        ) : null}
        {cardView.deducted ? (
          <p>
            {"Ayirilgan karta: "}
            <span className="tabular">{`− ${moneyText(cardView.deducted.value)}`}</span>
            {cardView.deducted.note ? ` — ${cardView.deducted.note}` : null}
          </p>
        ) : null}
        {cardView.footnote ? <p>{cardView.footnote}</p> : null}
        {since ? (
          <p>
            {"Zanjir boshlangan kun: "}
            <span className="tabular">{dayTitle(since)}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
