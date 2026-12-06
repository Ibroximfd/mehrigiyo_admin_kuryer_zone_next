import { asRecord } from "@/lib/parse";

/**
 * Filialning o'z ekranidagi nomi (178 G.1 A4): bosh kuryer «Toshkent 1» ni
 * «T1 — Chilonzor» deb ko'rishi mumkin. Faqat shu xodim ekranida; Excel va
 * server rasmiy nomni ishlatadi. Saqlanadi `me/ui-prefs/` da, kalit
 * `filial_report.names`, qiymat — `{"<id>": "nom"}` JSON satri. Sof modul.
 */
export const FILIAL_NAMES_KEY = "filial_report.names";
export const FILIAL_NAME_MAX = 40;

export type FilialNames = Readonly<Record<string, string>>;

export function parseFilialNames(raw: string | undefined): FilialNames {
  if (!raw) return {};
  try {
    const result: Record<string, string> = {};
    for (const [id, name] of Object.entries(asRecord(JSON.parse(raw)))) {
      if (/^\d+$/.test(id) && typeof name === "string" && name.trim()) result[id] = name.trim().slice(0, FILIAL_NAME_MAX);
    }
    return result;
  } catch {
    return {};
  }
}

export function serializeFilialNames(names: FilialNames): string {
  return JSON.stringify(names);
}

/** Nom qo'yish; bo'sh yoki rasmiy nom bilan bir xil — o'chirish (rasmiy nom ko'rinadi). */
export function withFilialName(names: FilialNames, filial: { id: number; name: string }, value: string): FilialNames {
  const next: Record<string, string> = { ...names };
  const name = value.trim().slice(0, FILIAL_NAME_MAX);
  if (!name || name === filial.name.trim()) delete next[String(filial.id)];
  else next[String(filial.id)] = name;
  return next;
}

/** Ekrandagi nom: o'z nomi bo'lsa — u, aks holda rasmiy. `official` — o'z nomi bo'lganda kichik yozuv uchun. */
export function shownFilialName(names: FilialNames, filial: { id: number; name: string }): { name: string; official: string | null } {
  const own = names[String(filial.id)];
  return own ? { name: own, official: filial.name } : { name: filial.name, official: null };
}
