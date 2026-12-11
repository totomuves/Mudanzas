// Servicio de restauración (incluye pintura): tipos y cálculo de cotización.
// El mismo cálculo se usa en el navegador (precio en vivo) y en el servidor
// (precio definitivo al pedir), así nadie puede manipular el precio.

import type { IconName } from "@/components/Icon";
import { isSaturday } from "@/lib/moving";

export type RestorationCategory = "pintura" | "restauracion";
export type RestorationUnit = "m2" | "unidad" | "ambiente" | "trabajo";

export const CATEGORIES: { key: RestorationCategory; label: string; hint: string; icon: IconName }[] = [
  { key: "pintura", label: "Pintura", hint: "Muros, cielos, fachadas, puertas y ventanas", icon: "paintRoller" },
  { key: "restauracion", label: "Restauración", hint: "Muebles de madera, sillas, retapizado y pisos", icon: "armchair" },
];

export const UNITS: Record<RestorationUnit, { label: string; short: string; qty: string }> = {
  m2: { label: "por m²", short: "m²", qty: "Metros cuadrados" },
  unidad: { label: "por unidad", short: "u.", qty: "Cantidad" },
  ambiente: { label: "por ambiente", short: "amb.", qty: "Ambientes" },
  trabajo: { label: "precio fijo", short: "", qty: "" },
};

export type RestorationService = {
  slug: string;
  category: RestorationCategory;
  name: string;
  description: string;
  includes: string[];
  unit: RestorationUnit;
  unit_price: number;
  min_qty: number;
  est_days: number;
  sort_order: number;
  active: boolean;
};

export type RestorationSettings = {
  materials_pct: number;
  weekend_surcharge_pct: number;
  min_price: number;
  slot_times: string[];
  crews_per_slot: number;
  closed_weekdays: number[];
  min_notice_hours: number;
  booking_days_ahead: number;
  whatsapp: string | null;
};

/** Lo que se guarda en restoration_requests.items */
export type RestorationItem = {
  slug: string;
  name: string;
  category: RestorationCategory;
  unit: RestorationUnit;
  qty: number;
  unit_price: number;
  amount: number;
};

export type QuoteLine = { label: string; amount: number };

/** Cantidad válida para un trabajo (precio fijo = 1; mínimo según el trabajo). */
export function clampQty(s: Pick<RestorationService, "unit" | "min_qty">, qty: number) {
  if (s.unit === "trabajo") return 1;
  const n = Math.round(Number(qty) || 0);
  return Math.min(s.unit === "m2" ? 2000 : 50, Math.max(s.min_qty, n));
}

/** Arma las líneas del pedido a partir de {slug: cantidad}, ignorando trabajos que no existen. */
export function buildItems(services: RestorationService[], qtys: Record<string, number>): RestorationItem[] {
  return services
    .filter((s) => qtys[s.slug] !== undefined)
    .map((s) => {
      const qty = clampQty(s, qtys[s.slug]);
      return { slug: s.slug, name: s.name, category: s.category, unit: s.unit, qty, unit_price: s.unit_price, amount: qty * s.unit_price };
    });
}

export function computeRestorationQuote(
  input: { items: RestorationItem[]; materials: boolean; day?: string | null },
  s: RestorationSettings,
) {
  const lines: QuoteLine[] = input.items.map((i) => ({
    label: i.unit === "trabajo" ? i.name : `${i.name} (${i.qty.toLocaleString("es-CL")} ${UNITS[i.unit].short})`,
    amount: i.amount,
  }));
  const work = lines.reduce((sum, l) => sum + l.amount, 0);
  let subtotal = work;
  if (work > 0 && work < s.min_price) {
    lines.push({ label: "Ajuste a trabajo mínimo", amount: s.min_price - work });
    subtotal = s.min_price;
  }
  if (input.materials && s.materials_pct) {
    const m = Math.round((subtotal * s.materials_pct) / 100);
    lines.push({ label: `Pintura y materiales (${s.materials_pct}%)`, amount: m });
    subtotal += m;
  }
  if (input.day && isSaturday(input.day) && s.weekend_surcharge_pct && subtotal > 0) {
    const extra = Math.round((subtotal * s.weekend_surcharge_pct) / 100);
    lines.push({ label: `Recargo sábado (${s.weekend_surcharge_pct}%)`, amount: extra });
    subtotal += extra;
  }
  const total = Math.round(subtotal / 1000) * 1000;
  return { lines, total };
}

/** Ícono de un trabajo según su categoría. */
export function categoryIcon(c: string): IconName {
  return c === "pintura" ? "paintRoller" : "armchair";
}

/** Texto corto de lo pedido: "Pintura y restauración" */
export function wantsLabel(painting: boolean, restoration: boolean) {
  if (painting && restoration) return "Pintura y restauración";
  return painting ? "Pintura" : "Restauración";
}
