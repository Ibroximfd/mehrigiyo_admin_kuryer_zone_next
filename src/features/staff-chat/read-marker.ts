/**
 * «O'qildi» kursori (§15, logist va CRM saytlaridagi tuzatish): kursor faqat
 * oldinga suriladi; so'rov yiqilsa (tarmoq, 401 yangilash, 5xx) jimgina
 * yutilmaydi — kechiktirib qayta yuboriladi. Ilgari yiqilgan so'rov keyingi
 * xabar yoki tabga qaytishgacha kutardi, server esa kanalni o'qilmagan deb
 * bilardi — logistda ✓✓ chiqmasdi. Sof modul: tarmoq `send` da.
 */

/** Yiqilgan so'rov necha marta qayta yuboriladi. */
export const READ_RETRY_LIMIT = 3;

/** Birinchi qayta urinishgacha (keyingilari ikki baravardan): 1 s, 2 s, 4 s. */
export const READ_RETRY_DELAY_MS = 500;

export type ReadMarker = {
  /** Kursorni shu xabargacha suradi; `true` — so'rov ketdi (avvalgisidan yangiroq). */
  mark: (messageId: number) => boolean;
};

export function createReadMarker(
  send: (messageId: number) => Promise<unknown>,
  delay = READ_RETRY_DELAY_MS,
): ReadMarker {
  /** Serverga ketgan (yoki yo'lda turgan) eng katta kursor. */
  let marked = 0;

  const deliver = (messageId: number, attempt: number) => {
    send(messageId).catch(() => {
      // Yangiroq kursor ketgan bo'lsa — u buni ham qoplaydi.
      if (marked !== messageId) return;
      if (attempt >= READ_RETRY_LIMIT) {
        // Urinishlar tugadi — keyingi xabarda yoki tabga qaytganda yana (avvalgidek).
        marked = 0;
        return;
      }
      setTimeout(() => {
        if (marked === messageId) deliver(messageId, attempt + 1);
      }, delay * 2 ** (attempt + 1));
    });
  };

  return {
    mark(messageId) {
      if (messageId <= marked) return false;
      marked = messageId;
      deliver(messageId, 0);
      return true;
    },
  };
}
