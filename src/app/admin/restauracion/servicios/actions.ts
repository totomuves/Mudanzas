"use server";

import { revalidatePath } from "next/cache";
import { requireSection } from "@/lib/admin";

const FALTA_TIPOS = "Para usar tipos nuevos o cobro por hora falta correr la migración 20261211120000_tipos_servicio_hogar.sql en Supabase.";

export type ServiceState = { ok?: string; error?: string };

const UNITS = ["m2", "unidad", "ambiente", "hora", "trabajo"];

function refresh() {
  revalidatePath("/admin/restauracion/servicios");
  revalidatePath("/restauracion", "layout");
}

/** "Pintura de cielos" → "pintura-de-cielos" */
function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export async function saveRestorationService(_prev: ServiceState, f: FormData): Promise<ServiceState> {
  const { supabase } = await requireSection("restauracion");
  const slug = String(f.get("slug") ?? "").trim();
  const name = String(f.get("name") ?? "").trim().slice(0, 60);
  const description = String(f.get("description") ?? "").trim().slice(0, 200);
  const category = String(f.get("category") ?? "");
  const unit = String(f.get("unit") ?? "");
  const includes = String(f.get("includes") ?? "")
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 10);
  const unit_price = parseInt(String(f.get("unit_price") ?? "").replace(/\D/g, ""), 10);
  const min_qty = parseInt(String(f.get("min_qty") ?? "1"), 10);
  const est_days = Number(String(f.get("est_days") ?? "").replace(",", "."));

  if (name.length < 2) return { error: "Escribe el nombre del trabajo." };
  if (!/^[a-z0-9-]{2,40}$/.test(category)) return { error: "Elige el tipo de servicio." };
  if (!UNITS.includes(unit)) return { error: "Elige cómo se cobra." };
  if (!Number.isFinite(unit_price) || unit_price < 0) return { error: "Escribe el precio." };
  if (!Number.isFinite(min_qty) || min_qty < 1 || min_qty > 1000) return { error: "El mínimo debe ser entre 1 y 1.000." };
  if (!Number.isFinite(est_days) || est_days <= 0 || est_days > 99) return { error: "Revisa los días estimados." };

  const row = {
    name,
    description,
    category,
    unit,
    includes,
    unit_price,
    min_qty: unit === "trabajo" ? 1 : min_qty,
    est_days: Math.round(est_days * 10) / 10,
    active: f.get("active") === "on",
  };

  if (slug) {
    const { error } = await supabase.from("restoration_services").update(row).eq("slug", slug);
    if (error) return { error: error.code === "23514" ? FALTA_TIPOS : "No se pudo guardar. Intenta de nuevo." };
    refresh();
    return { ok: "Cambios guardados." };
  }

  const { data: all, error: listError } = await supabase.from("restoration_services").select("slug, sort_order");
  if (listError) return { error: "Falta correr la migración 20261211100000_restauracion.sql en Supabase." };
  const taken = new Set((all ?? []).map((s) => s.slug));
  const base = slugify(name) || "trabajo";
  let newSlug = base;
  for (let i = 2; taken.has(newSlug); i++) newSlug = `${base}-${i}`;
  const sort_order = Math.max(-1, ...(all ?? []).map((s) => s.sort_order)) + 1;

  const { error } = await supabase.from("restoration_services").insert({ ...row, slug: newSlug, sort_order });
  if (error) return { error: error.code === "23514" ? FALTA_TIPOS : "No se pudo crear el trabajo. Intenta de nuevo." };
  refresh();
  return { ok: "Trabajo creado." };
}

/** Sube o baja un trabajo en la lista de precios. */
export async function moveRestorationService(f: FormData) {
  const { supabase } = await requireSection("restauracion");
  const slug = String(f.get("slug"));
  const dir = f.get("dir") === "up" ? -1 : 1;
  // Se ordena dentro de su tipo (pintura o restauración)
  const { data } = await supabase.from("restoration_services").select("slug, category, sort_order").order("sort_order").order("slug");
  const category = (data ?? []).find((s) => s.slug === slug)?.category;
  const list = (data ?? []).filter((s) => s.category === category);
  const slots = list.map((s) => s.sort_order);
  const i = list.findIndex((s) => s.slug === slug);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  // Mantiene los mismos números de orden del tipo, solo cambia quién va en cada uno
  const order: number[] = [];
  slots.forEach((n, idx) => order.push(idx > 0 && n <= order[idx - 1] ? order[idx - 1] + 1 : n));
  await Promise.all(
    list.map((s, idx) => (s.sort_order === order[idx] ? null : supabase.from("restoration_services").update({ sort_order: order[idx] }).eq("slug", s.slug))),
  );
  refresh();
}
