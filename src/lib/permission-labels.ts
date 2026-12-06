/**
 * Bosh kuryer dopusk kalitlari → o'zbekcha nom (logist saytidagi
 * `PERMISSION_LABELS` bilan bir xil). `403` xabarida kalit o'rniga shu nom
 * chiqadi (javob 192 §1.3); notanish kalit — o'zicha.
 */
const PERMISSION_LABELS: Readonly<Record<string, string>> = {
  "orders.dispatch": "Zakazni yo'lga chiqarish",
  "couriers.manage": "Kuryerlarni boshqarish",
  "zones.manage": "Zonalarni boshqarish",
  "cash.accept": "Kuryerdan naqd qabul qilish (kassa)",
  "warehouse.view_courier_stores": "Kuryer omborlarini ko'rish",
  "view.analytics": "Analitika",
  "cash.handover_filial": "Filialga pul topshirish",
  "orders.import_filial": "Filial zakazlarini fayldan yuklash",
  // 197 A1/H6: `chief/me/` da hamma bosh kuryerga `true`; sayt bo'limni dopusk bilan yopmaydi (egasi, 2026-12-06).
  "view.filial_report": "Filiallar hisoboti",
};

export function permissionLabel(key: string): string {
  return PERMISSION_LABELS[key] ?? key;
}
