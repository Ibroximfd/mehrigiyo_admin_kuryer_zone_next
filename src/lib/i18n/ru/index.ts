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
};
