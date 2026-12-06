import ky, { isHTTPError, isNetworkError, isTimeoutError } from "ky";

import { API_BASE_URL, ENDPOINTS, isAuthEndpoint } from "@/lib/api-constants";
import { DEMO_MODE } from "@/lib/demo/mode";
import { demoRequest } from "@/lib/demo/mock/router";
import type { DemoFile } from "@/lib/demo/mock/router";
import { localeInfo } from "@/lib/i18n/locale";
import { permissionLabel } from "@/lib/permission-labels";
import { sessionStorage } from "@/lib/session-storage";
import { currentLocale } from "@/stores/locale-store";

/**
 * Tarmoq qatlami — `core/network/api_client.dart` va `dio_interceptor.dart`
 * ning ko'chirmasi.
 *
 *  1. Har bir so'rovga `Authorization: Bearer <access>` qo'shadi.
 *  2. 401 kelganda tokenni bir marta yangilab, so'rovni qayta yuboradi.
 *  3. Refresh ham rad etilsa — sessiyani tugatadi.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Xatolik turi
// ─────────────────────────────────────────────────────────────────────────────

export class ApiError extends Error {
  readonly status?: number;
  readonly data?: unknown;
  /**
   * Backendning mashina o'qiydigan xato kodi (`price_increase_forbidden`,
   * `gift_not_available`, ...). Matn o'zgarishi mumkin, kod — yo'q,
   * shuning uchun shoxlanish shu bo'yicha qilinadi.
   */
  readonly code?: string;

  constructor(
    message: string,
    status?: number,
    data?: unknown,
    code?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.code = code;
  }
}

/** Xato kodini javobdan ajratadi. */
export function errorCode(error: unknown): string | null {
  return error instanceof ApiError ? (error.code ?? null) : null;
}

/**
 * Backend xatolik javobidan odam o'qiy oladigan xabarni ajratadi.
 * DRF validatsiya xatolari `{field: ["xabar"]}` ko'rinishida keladi —
 * ularning hammasini yig'ib chiqaramiz.
 */
function extractMessage(data: unknown, fallback: string): string {
  if (typeof data === "string" && data.trim()) {
    // Nginx/Django xatolik sahifasi HTML qaytaradi — uni operatorga
    // ko'rsatib bo'lmaydi, tushunarli zaxira matn afzal.
    return data.trimStart().startsWith("<") ? fallback : data;
  }

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;

    for (const key of ["detail", "message", "error", "non_field_errors"]) {
      const value = record[key];
      if (typeof value === "string" && value) return value;
      if (Array.isArray(value) && value.length) return String(value[0]);
    }

    // Maydonlar bo'yicha validatsiya xatolari — tekis yoki `fields{}` ichida
    // (`409 phone_taken`: `fields.phone` — raqam kimda band).
    const parts: string[] = [];
    const fields = record.fields;
    const sources =
      fields && typeof fields === "object" && !Array.isArray(fields)
        ? [...Object.values(record), ...Object.values(fields)]
        : Object.values(record);
    for (const value of sources) {
      if (typeof value === "string" && value) parts.push(value);
      else if (Array.isArray(value)) parts.push(...value.map(String));
    }
    if (parts.length) return parts.join("\n");
  }

  return fallback;
}

/**
 * Status kodiga qarab xabar — faqat tanada foydali matn bo'lmagan holatlar.
 *
 * `413` — so'rov Django'ga umuman yetib bormagan: yo'ldagi nginx
 * (bizniki yoki backendniki) fayl chegarasidan katta tanani HTML sahifa
 * bilan rad etadi. Undan `extractMessage` hech narsa chiqara olmaydi va
 * operator "Fayl yuborishda xatolik" degan umumiy matnni ko'rardi —
 * sababi esa fayl hajmi.
 */
function messageForStatus(
  status: number,
  data: unknown,
  fallback: string,
): string {
  if (status === 413) {
    return "Fayl juda katta — server qabul qilmadi. Kichikroq fayl yuboring.";
  }
  if (status === 403) {
    const denied = accessDeniedMessage(data);
    if (denied) return denied;
  }
  return extractMessage(data, fallback);
}

const ACCESS_DENIED_TEXT = "Bu amal uchun dopusk yo'q — uni rahbaringiz beradi";

/** `fields.permission` — satr (sahifa kaliti) yoki ro'yxat (`chief/filial-report/*`, `chief/order-imports/*`). */
function deniedPermissionKeys(fields: Record<string, unknown>): string[] {
  const raw = fields.permission;
  const list = Array.isArray(raw) ? raw : [raw];
  return [...new Set(list.filter((key): key is string => typeof key === "string" && key.trim() !== ""))];
}

/**
 * Javob 192 §1.3: `403 forbidden {code, detail}` va `403 permission_denied
 * {code, detail, fields}` — ikkalasi ham «dopusk yo'q». Kalit kelsa — uning
 * nomi, aks holda serverning `detail` matni (`address-ledger/remove/` da kalit
 * shu matnda). Boshqa kod — `null` (oddiy matn olinadi).
 */
export function accessDeniedMessage(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (record.code !== "forbidden" && record.code !== "permission_denied") return null;
  const detail = typeof record.detail === "string" ? record.detail.trim() : "";
  const fields = record.fields && typeof record.fields === "object" ? (record.fields as Record<string, unknown>) : {};
  const keys = record.code === "permission_denied" ? deniedPermissionKeys(fields) : [];
  if (keys.length === 0) return detail || ACCESS_DENIED_TEXT;
  // Bir nechta kalit: «A», «B» — tarjima kaliti bitta (`«{x}» dopuski yo'q …`).
  return `«${keys.map(permissionLabel).join("», «")}» dopuski yo'q — uni rahbaringiz beradi`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Sessiya tugaganini bildirish
// ─────────────────────────────────────────────────────────────────────────────

let onSessionExpired: (() => void) | null = null;

export function setOnSessionExpired(callback: (() => void) | null) {
  onSessionExpired = callback;
}

function endSession() {
  sessionStorage.clear();
  onSessionExpired?.();
}

// ─────────────────────────────────────────────────────────────────────────────
// Token yangilash (bir vaqtda faqat bitta so'rov ketadi)
// ─────────────────────────────────────────────────────────────────────────────

const bareClient = ky.create({
  prefix: API_BASE_URL,
  timeout: 30_000,
  retry: 0,
});

let refreshInFlight: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const payload = await bareClient
    .post(ENDPOINTS.refresh, { json: { refresh: sessionStorage.refreshToken } })
    .json<{ access?: string; refresh?: string }>();

  if (!payload.access) throw new Error("Refresh javobida access token yo'q");

  sessionStorage.saveTokens({
    access: payload.access,
    refresh: payload.refresh ?? null,
  });
  return payload.access;
}

async function obtainFreshToken(usedAuthHeader: string | null): Promise<string> {
  // Boshqa so'rov allaqachon yangilab ulgurgan bo'lishi mumkin.
  const current = sessionStorage.accessToken;
  if (current && usedAuthHeader !== `Bearer ${current}`) return current;

  try {
    refreshInFlight ??= refreshAccessToken();
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Til
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mobil ilova bilan bir xil shartnoma: `X-Lang: <SupportedLocale.id>`
 * (`ru` | `uz` | `uz-Cyrl`). `/api` bir xil origin orqali proksilanadi,
 * ya'ni qo'shimcha sarlavha CORS preflight talab qilmaydi.
 */
const LANGUAGE_HEADER = "X-Lang";

function apiLanguage(): string {
  return localeInfo(currentLocale()).apiLang;
}

// ─────────────────────────────────────────────────────────────────────────────
// Token qachon yangilanadi, sessiya qachon tugaydi
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Token faqat `401` da yangilanadi. ky tarmoq xatosida ham so'rovni qayta
 * yuboradi va `beforeRetry` ni chaqiradi — u holda token va sessiyaga
 * tegilmaydi, so'rov shunchaki qayta ketadi.
 */
export function needsTokenRefresh(error: unknown): boolean {
  return isHTTPError(error) && error.response.status === 401;
}

/**
 * Refresh o'tmadi: sessiya faqat backend uni rad etsa (`4xx` yoki buzuq javob)
 * tugaydi. Internet uzilishi, timeout va `5xx` da sessiya qoladi — aks holda
 * mobil internetdagi foydalanuvchi bir lahzalik uzilishdan chiqib ketardi.
 */
export function refreshRejected(error: unknown): boolean {
  if (isNetworkError(error) || isTimeoutError(error)) return false;
  if (isHTTPError(error)) return error.response.status < 500;
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// Asosiy klient
// ─────────────────────────────────────────────────────────────────────────────

const client = ky.create({
  prefix: API_BASE_URL,
  timeout: 30_000,
  headers: { Accept: "application/json" },

  retry: {
    limit: 1,
    statusCodes: [401],
    methods: ["get", "post", "put", "patch", "delete", "head"],
    delay: () => 0,
  },

  hooks: {
    beforeRequest: [
      ({ request }) => {
        // Backend matnlari (xato, status nomi) tanlangan tilda kelsin.
        request.headers.set(LANGUAGE_HEADER, apiLanguage());
        const token = sessionStorage.accessToken;
        const path = new URL(request.url).pathname;
        if (token && !isAuthEndpoint(path)) {
          request.headers.set("Authorization", `Bearer ${token}`);
        }
      },
    ],

    beforeRetry: [
      async ({ request, error }) => {
        const path = new URL(request.url).pathname;

        // Login/refresh'dan kelgan 401 — noto'g'ri parol yoki o'lik refresh
        // token, ya'ni token yangilash bilan hal bo'lmaydi.
        if (isAuthEndpoint(path)) throw error;
        // Tarmoq xatosi — ky o'zi qayta yuboradi; token va sessiyaga tegilmaydi.
        if (!needsTokenRefresh(error)) return;
        if (!sessionStorage.canRefresh) {
          endSession();
          throw error;
        }

        try {
          const access = await obtainFreshToken(
            request.headers.get("Authorization"),
          );
          request.headers.set("Authorization", `Bearer ${access}`);
        } catch (refreshError) {
          // Tarmoq uzilishi sessiyani o'ldirmaydi — faqat backend rad etsa.
          if (refreshRejected(refreshError)) {
            endSession();
          }
          throw error;
        }
      },
    ],
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// Qulay o'ramlar
// ─────────────────────────────────────────────────────────────────────────────

export type QueryValue = string | number | boolean | null | undefined;

function toSearchParams(params?: Record<string, QueryValue>) {
  if (!params) return undefined;
  const entries = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== null && value !== "",
  ) as Array<[string, string | number | boolean]>;
  return entries.length ? Object.fromEntries(entries) : undefined;
}

type RequestOptions = {
  searchParams?: Record<string, QueryValue>;
  json?: unknown;
  /** Fayl yuborish uchun — `Content-Type` ni brauzer o'zi qo'yadi. */
  body?: FormData;
  signal?: AbortSignal;
  fallbackError?: string;
  /**
   * So'rov uchun alohida kutish chegarasi (ms). Ommaviy taqsimlash serverda
   * 120 soniyagacha ishlaydi (hujjat 68 §3) — sukutdagi 30 soniya yetmaydi.
   */
  timeout?: number;
  /**
   * Qo'shimcha sarlavhalar — masalan `Idempotency-Key` (fayldan yuklash commiti,
   * javob 189 §1.6): qayta yuborilgan so'rov serverda ikkinchi marta bajarilmaydi.
   */
  headers?: Record<string, string>;
  /**
   * Sahifa yopilayotganda ham so'rov yetib borsin («Qo'llanma» jarayonining
   * oxirgi xabari, javob 194 §3).
   */
  keepalive?: boolean;
};

async function request<T>(
  method: "get" | "post" | "put" | "patch" | "delete",
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    searchParams,
    json,
    body,
    signal,
    timeout,
    headers,
    keepalive,
    fallbackError = "Server xatosi yuz berdi",
  } = options;

  if (DEMO_MODE) return demoResponse<T>(method, path, options, fallbackError);

  try {
    const response = await client(path, {
      method,
      searchParams: toSearchParams(searchParams),
      ...(json === undefined ? {} : { json }),
      ...(body === undefined ? {} : { body }),
      ...(signal ? { signal } : {}),
      ...(timeout ? { timeout } : {}),
      ...(headers ? { headers } : {}),
      ...(keepalive ? { keepalive: true } : {}),
    });

    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  } catch (error) {
    throw toApiError(error, fallbackError);
  }
}

/** ky xatosini `ApiError` ga aylantiradi (bekor qilingan so'rov — o'z holicha). */
function toApiError(error: unknown, fallbackError: string): unknown {
  if (isHTTPError(error)) {
    const payload = error.data as Record<string, unknown> | undefined;
    return new ApiError(
      messageForStatus(error.response.status, error.data, fallbackError),
      error.response.status,
      error.data,
      typeof payload?.code === "string" ? payload.code : undefined,
    );
  }
  if (isTimeoutError(error)) {
    return new ApiError("So'rov vaqti tugadi. Qaytadan urinib ko'ring.");
  }
  // So'rov bekor qilingan bo'lsa (yangi filtr), uni yuqoriga o'tkazamiz —
  // TanStack Query buni xatolik deb ko'rsatmasligi kerak.
  if (error instanceof DOMException && error.name === "AbortError") return error;

  return new ApiError("Tarmoq xatosi. Internetingizni tekshiring.");
}

/**
 * Demo rejim — yagona ulanish nuqtasi: so'rov namuna bazaga beriladi, javob
 * va xato haqiqiy yo'ldagidek (`ApiError`, kod, holat) qaytadi. Xato matni
 * chaqiruvchining `fallbackError` i — demo baza o'zi matn yozmaydi.
 */
async function demoResponse<T>(
  method: "get" | "post" | "put" | "patch" | "delete",
  path: string,
  options: RequestOptions,
  fallbackError: string,
): Promise<T> {
  const response = await demoRequest(
    { method, path, searchParams: options.searchParams, json: options.json },
    options.signal,
  );
  if (response.status >= 400) {
    const payload = response.data as Record<string, unknown> | undefined;
    const code = typeof payload?.code === "string" ? payload.code : undefined;
    throw new ApiError(fallbackError, response.status, response.data, code);
  }
  // Nusxa — ekran javobni o'zgartirsa ham baza buzilmaydi.
  return structuredClone(response.data) as T;
}

// ─────────────────────────────────────────────────────────────────────────────
// Fayl yuklab olish (eksport)
// ─────────────────────────────────────────────────────────────────────────────

export type DownloadedFile = { blob: Blob; fileName: string | null };

/**
 * `Content-Disposition` dan fayl nomi: `filename*=UTF-8''…` ustun, keyin
 * oddiy `filename="…"`. Topilmasa `null`.
 */
export function contentDispositionFileName(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*(?:UTF-8|utf-8)?''([^;]+)/.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, "")) || null;
    } catch {
      // Buzuq kodlash — oddiy `filename` ga tushamiz.
    }
  }
  const plain = /filename\s*=\s*("([^"]*)"|[^;]+)/.exec(header);
  const name = (plain?.[2] ?? plain?.[1] ?? "").trim();
  return name || null;
}

/**
 * GET → fayl (blob) + `Content-Disposition` dagi nomi. Token yangilash va
 * xato kodlari oddiy so'rovlardagidek (`ApiError`, `code` bo'yicha). Fayl
 * serverda yasaladi — kutish chegarasi uzunroq.
 */
async function download(
  path: string,
  options: Omit<RequestOptions, "json" | "body"> = {},
): Promise<DownloadedFile> {
  const { searchParams, signal, fallbackError = "Faylni yuklab bo'lmadi" } = options;

  if (DEMO_MODE) {
    const file = await demoResponse<DemoFile>("get", path, options, fallbackError);
    return { blob: new Blob([file.content], { type: file.contentType }), fileName: file.fileName };
  }

  try {
    const response = await client(path, {
      method: "get",
      timeout: 120_000,
      searchParams: toSearchParams(searchParams),
      headers: { Accept: "*/*" },
      ...(signal ? { signal } : {}),
    });
    return {
      blob: await response.blob(),
      fileName: contentDispositionFileName(response.headers.get("Content-Disposition")),
    };
  } catch (error) {
    throw toApiError(error, fallbackError);
  }
}

export const api = {
  download,
  get: <T>(path: string, options?: Omit<RequestOptions, "json" | "body">) =>
    request<T>("get", path, options),
  post: <T>(path: string, options?: RequestOptions) =>
    request<T>("post", path, options),
  put: <T>(path: string, options?: RequestOptions) =>
    request<T>("put", path, options),
  patch: <T>(path: string, options?: RequestOptions) =>
    request<T>("patch", path, options),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>("delete", path, options),
};

export function errorMessage(error: unknown, fallback = "Xatolik yuz berdi") {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
