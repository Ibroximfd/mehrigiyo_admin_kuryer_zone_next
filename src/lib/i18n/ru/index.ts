import type { Dictionary } from "../matcher";

import { CASH_SHEET } from "./cash-sheet";
import { COMMON } from "./common";
import { COURIER_APP } from "./courier-app";
import { COURIERS } from "./couriers";
import { ORDERS } from "./orders";
import { PANEL } from "./panel";
import { CHIEF } from "./chief";
import { DISPATCH } from "./dispatch";
import { SALES_SHEET } from "./sales-sheet";
import { SELECTION } from "./selection";
import { SKLAD_SHEET } from "./sklad-sheet";
import { SKLAD_125 } from "./sklad-125";
import { TRACKED_PRODUCTS } from "./tracked-products";
import { CENTERS_136 } from "./centers-136";
import { REOPEN_166 } from "./reopen-166";
import { URGENT } from "./urgent";
import { ZONES } from "./zones";
import { FILIAL_REPORT_187 } from "./filial-report-187";
import { STOPS_188 } from "./stops-188";
import { CARD_176 } from "./card-176";
import { CHAT_185 } from "./chat-185";
import { ORDER_IMPORT_189 } from "./order-import-189";
import { ANSWERS_192_CHAT } from "./answers-192-chat";
import { ANSWERS_192_CHIEF } from "./answers-192-chief";
import { QR_193 } from "./qr-193";
import { QOLLANMA_183 } from "./qollanma-183";
import { ANSWER_199 } from "./answer-199";
import { CHAT_1206 } from "./chat-1206";
import { COURIER_TRANSFER_203 } from "./courier-transfer-203";
import { STAFF_CHAT_205 } from "./staff-chat-205";
import { MULTI_LOGISTICS_206 } from "./multi-logistics-206";
import { SALES_SHEET_215 } from "./sales-sheet-215";
import { COURIER_CHAT_228 } from "./courier-chat-228";
import { MONEY_REDESIGN } from "./money-redesign";
import { CASH_SPLIT_234 } from "./cash-split-234";
import { JAVOB_235F } from "./javob-235f";
import { CHAT_L5_2026_12_12 } from "./chat-l5-2026-12-12";
import { CHAT_MEDIA } from "./chat-media";

/**
 * Rus lug'ati — bo'limlar bo'yicha bo'lingan. Bir xil kalit ikki joyda
 * bo'lsa, keyingisi ustun (aniqroq bo'lim — oxirida).
 */
export const RU_DICTIONARY: Dictionary = {
  ...COMMON,
  ...PANEL,
  ...ORDERS,
  ...COURIERS,
  ...COURIER_APP,
  ...ZONES,
  ...CHIEF,
  ...DISPATCH,
  ...SALES_SHEET,
  ...CASH_SHEET,
  ...SKLAD_SHEET,
  ...URGENT,
  ...SKLAD_125,
  ...CENTERS_136,
  ...SELECTION,
  ...REOPEN_166,
  ...TRACKED_PRODUCTS,
  ...FILIAL_REPORT_187,
  ...STOPS_188,
  ...CARD_176,
  ...CHAT_185,
  ...ORDER_IMPORT_189,
  ...ANSWERS_192_CHAT,
  ...ANSWERS_192_CHIEF,
  ...QR_193,
  ...QOLLANMA_183,
  ...ANSWER_199,
  ...CHAT_1206,
  ...COURIER_TRANSFER_203,
  ...STAFF_CHAT_205,
  ...MULTI_LOGISTICS_206,
  ...SALES_SHEET_215,
  ...COURIER_CHAT_228,
  ...MONEY_REDESIGN,
  ...CASH_SPLIT_234,
  ...JAVOB_235F,
  ...CHAT_L5_2026_12_12,
  ...CHAT_MEDIA,
};
