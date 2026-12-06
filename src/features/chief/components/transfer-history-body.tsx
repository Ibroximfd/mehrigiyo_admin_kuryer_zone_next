import { transferHistoryClose, transferHistoryQuote, transferHistoryTitle } from "../transfer-history";
import type { TransferHistory } from "../transfer-history";
import { TransferCloseReason, TransferPair } from "./transfer-parts";

/**
 * Tarixdagi uzatish qatori (203 §7.2): sarlavha, «A → B», yopilish sababi va
 * kuryer sababi yoki logist izohi. Vaqt va aktor — umumiy qatorda (Timeline).
 * `fallbackText` — tasdiqdagi qayta biriktirishda kuryerlar `payload` da
 * kelmasa, serverning tayyor jumlasi.
 */
export function TransferHistoryBody({ history, fallbackText }: { history: TransferHistory; fallbackText: string | null }) {
  const close = transferHistoryClose(history);
  const quote = transferHistoryQuote(history);
  const hasPair = Boolean(history.fromCourier || history.toCourier);
  return (
    <>
      <p className="text-ink text-dense font-medium">{transferHistoryTitle(history)}</p>
      {hasPair ? (
        <TransferPair from={history.fromCourier} to={history.toCourier} className="text-ink-muted text-meta" />
      ) : fallbackText ? (
        <p className="text-ink-muted text-meta">{fallbackText}</p>
      ) : null}
      {close ? (
        <p className="text-ink-muted text-meta">
          <TransferCloseReason close={close} />
        </p>
      ) : null}
      {quote ? (
        <p className="text-ink-muted text-meta break-words" data-no-translit>
          {`«${quote}»`}
        </p>
      ) : null}
    </>
  );
}
