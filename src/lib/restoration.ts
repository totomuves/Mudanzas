// Servicio de restauración (incluye pintura): tipos y cálculo de cotización.
// El mismo cálculo se usa en el navegador (precio en vivo) y en el servidor
// (precio definitivo al pedir), así nadie puede manipular el precio.

import type { IconName } from "@/components/Icon";
import { isSaturday } from "@/lib/moving";

/** Slug de un tipo de servicio (pintura, restauracion, instalacion…). Los tipos se editan en el admin. */
export type RestorationCategory = string;
export type RestorationUnit = "m2" | "unidad" | "ambiente" | "hora" | "trabajo";

export type CategoryRow = {
  slug: string;
  name: string;
  hint: string;
  icon: string;
  sort_order: number;
  active: boolean;
};

/** Íconos que se pueden elegir para un tipo de servicio. */
export const CATEGORY_ICON_CHOICES: { key: IconName; label: string }[] = [
  { key: "paintRoller", label: "Rodillo" },
  { key: "brush", label: "Brocha" },
  { key: "armchair", label: "Sillón" },
  { key: "drill", label: "Taladro" },
  { key: "tools", label: "Llave" },
  { key: "hammer", label: "Martillo" },
  { key: "tv", label: "Televisor" },
  { key: "washer", label: "Lavadora" },
  { key: "cctv", label: "Cámara" },
  { key: "plug", label: "Enchufe" },
  { key: "lamp", label: "Lámpara" },
  { key: "home", label: "Casa" },
];

/** Tipos por defecto (se usan si la tabla de tipos aún no existe). */
export const DEFAULT_CATEGORIES: CategoryRow[] = [
  { slug: "pintura", name: "Pintura", hint: "Muros, cielos, fachadas, puertas y ventanas", icon: "paintRoller", sort_order: 1, active: true },
  { slug: "restauracion", name: "Restauración", hint: "Muebles de madera, sillas, retapizado y pisos", icon: "armchair", sort_order: 2, active: true },
];

export function iconOf(icon: string): IconName {
  return (CATEGORY_ICON_CHOICES.find((c) => c.key === icon)?.key ?? "tools") as IconName;
}

export const UNITS: Record<RestorationUnit, { label: string; short: string; qty: string }> = {
  m2: { label: "por m²", short: "m²", qty: "Metros cuadrados" },
  unidad: { label: "por unidad", short: "u.", qty: "Cantidad" },
  ambiente: { label: "por ambiente", short: "amb.", qty: "Ambientes" },
  hora: { label: "por hora", short: "h", qty: "Horas" },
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
  return Math.min(s.unit === "m2" ? 2000 : s.unit === "hora" ? 40 : 50, Math.max(s.min_qty, n));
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

/** Ícono de un trabajo según su tipo. */
export function categoryIcon(slug: string, categories: CategoryRow[] = DEFAULT_CATEGORIES): IconName {
  return iconOf(categories.find((c) => c.slug === slug)?.icon ?? "tools");
}

/** Texto corto de lo pedido: "Pintura, Restauración e Instalaciones y armado" */
export function categoriesLabel(slugs: string[], categories: CategoryRow[] = DEFAULT_CATEGORIES) {
  const names = slugs.map((s) => categories.find((c) => c.slug === s)?.name ?? s);
  if (names.length === 0) return "Trabajos para el hogar";
  if (names.length === 1) return names[0];
  const last = names[names.length - 1];
  const y = /^h?[iíIÍ]/.test(last) ? "e" : "y";
  return `${names.slice(0, -1).join(", ")} ${y} ${last.charAt(0).toLowerCase()}${last.slice(1)}`;
}

/** Tipos pedidos en una solicitud (las antiguas solo tienen pintura/restauración). */
export function requestCategories(r: { categories?: string[] | null; items?: RestorationItem[]; wants_painting?: boolean; wants_restoration?: boolean }) {
  if (r.categories && r.categories.length) return r.categories;
  const fromItems = Array.from(new Set((r.items ?? []).map((i) => i.category)));
  if (fromItems.length) return fromItems;
  return [r.wants_painting ? "pintura" : null, r.wants_restoration ? "restauracion" : null].filter(Boolean) as string[];
}
