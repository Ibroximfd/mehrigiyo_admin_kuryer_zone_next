import { staffFileProblem } from "./error-hints";
import { staffKindForFile } from "./types";

/** Fayl turi — server ham shunday aniqlaydi (`staffKindForFile`). */
type StaffFileKind = ReturnType<typeof staffKindForFile>;

/**
 * Telegram'dagi kabi bir martada yuboriladigan fayllar to'plami (rasm, video,
 * hujjat): yuborishdan oldin oynada ko'rinadi, izoh yoziladi, keyin hammasi
 * ketma-ket ketadi. Bu faylda — sof qoidalar (DOM va holat yo'q), testlanadi.
 */

/** Bir martada ko'pi bilan nechta fayl — Telegram albomidagidek. */
export const MEDIA_BATCH_LIMIT = 10;

/** Yuboriladigan bitta fayl: video bo'lsa — oynada o'lchangan davomiyligi. */
export type OutgoingFile = { file: File; duration: number | null };

/** To'plamdagi xabar: fayl, izoh (faqat oxirgisida) va davomiylik. */
export type BatchMessage = { file: File; text: string; duration: number | null };

/** Oynadagi bitta element. `previewUrl` — rasm/video uchun `blob:` manzil. */
export type MediaBatchItem = {
  id: string;
  file: File;
  kind: StaffFileKind;
  previewUrl: string | null;
  duration: number | null;
};

/** Rasm yoki video — katakda ko'rinadi; qolganlari ro'yxat qatori. */
export function isVisualKind(kind: string): boolean {
  return kind === "image" || kind === "video";
}

/**
 * Oyna sarlavhasi: «Rasm», «3 ta rasm», «Video», «2 ta media», «Fayl»…
 * Rasm va video aralash — «media»; hujjat qo'shilsa — hammasi «fayl».
 */
export function mediaBatchTitle(kinds: readonly string[]): string {
  const count = kinds.length;
  if (count === 0) return "Fayl yuborish";
  const images = kinds.every((kind) => kind === "image");
  const videos = kinds.every((kind) => kind === "video");
  const visual = kinds.every(isVisualKind);
  if (count === 1) {
    if (images) return "Rasm";
    if (videos) return "Video";
    return "Fayl";
  }
  if (images) return `${count} ta rasm`;
  if (videos) return `${count} ta video`;
  if (visual) return `${count} ta media`;
  return `${count} ta fayl`;
}

/**
 * Qaysi fayllar to'plamga qo'shiladi.
 *
 * Bo'sh yoki chegaradan katta fayl rad etiladi (sababi bilan — chaqiruvchi
 * ko'rsatadi); to'plam to'lgach ortgani `overflow` da sanaladi.
 */
export function acceptBatchFiles(
  currentCount: number,
  files: readonly File[],
  limit = MEDIA_BATCH_LIMIT,
): { accepted: File[]; rejected: string[]; overflow: number } {
  const accepted: File[] = [];
  const rejected: string[] = [];
  let overflow = 0;
  for (const file of files) {
    // Bo'sh, taqiqlangan tur (185 §3.7) yoki chegaradan katta.
    const reason = staffFileProblem(file);
    if (reason) {
      rejected.push(reason);
      continue;
    }
    if (currentCount + accepted.length >= limit) {
      overflow += 1;
      continue;
    }
    accepted.push(file);
  }
  return { accepted, rejected, overflow };
}

/**
 * Yuborish tartibi: fayllar tanlangan tartibda, izoh — OXIRGISIDA.
 *
 * Har fayl alohida xabar bo'lib ketadi (server albom bilmaydi); izoh oxirgi
 * rasm ostida tursa, lentada u butun to'plamning izohi bo'lib o'qiladi.
 */
export function planBatchSend(items: readonly OutgoingFile[], caption: string): BatchMessage[] {
  const text = caption.trim();
  return items.map((item, index) => ({
    file: item.file,
    duration: item.duration,
    text: index === items.length - 1 ? text : "",
  }));
}

type PasteData = Pick<DataTransfer, "files" | "getData"> & { readonly items?: DataTransferItemList };

/**
 * Buferdagi fayllar. Skrinshot (Win+Shift+S, PrtScn) ba'zi brauzerlarda
 * `files` da emas, faqat `items` da keladi — ikkalasi ham o'qiladi.
 */
function clipboardFiles(data: PasteData): File[] {
  const files = Array.from(data.files ?? []);
  if (files.length > 0) return files;
  return Array.from(data.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
}

/**
 * Qo'yilgan (Ctrl+V) narsadan fayllar.
 *
 * Fayl bo'lmasa yoki bufer matn bo'lsa (Word'dan nusxa — matn bilan birga
 * rasm ham keladi) — bo'sh ro'yxat: oddiy matn qo'yish o'zgarmaydi. Faqat
 * fayl nomlari matn bo'lib kelgan holat (Finder'dan nusxa) fayl deb olinadi.
 */
export function pastedFiles(data: PasteData | null): File[] {
  if (!data) return [];
  const files = clipboardFiles(data);
  if (files.length === 0) return [];
  const text = data.getData("text/plain").trim();
  if (!text) return files;
  const names = new Set(files.map((file) => file.name));
  return text.split(/\r?\n/).every((line) => names.has(line.trim())) ? files : [];
}

/** Sudrab olib kelinayotgan narsa faylmi (matn yoki havola emas). */
export function draggingFiles(types: readonly string[] | DOMStringList | null | undefined): boolean {
  return Array.from(types ?? []).includes("Files");
}
