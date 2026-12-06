"use client";

import { useCourierTransferLive } from "../use-courier-transfer-live";
import { useTransfersAvailable } from "../use-courier-transfers";

/**
 * Panel karkasida bir marta: kuryer almashish hodisalari butun sayt bo'ylab
 * tinglanadi — menyudagi son, ro'yxat va zakaz belgisi qaysi sahifa ochiq
 * bo'lsa ham yangilanadi. Hodisalar chat soketidan keladi (ikkinchi ulanish
 * yo'q); server bo'limni bilmasa tinglanmaydi.
 */
export function CourierTransferLive() {
  useCourierTransferLive(useTransfersAvailable());
  return null;
}
