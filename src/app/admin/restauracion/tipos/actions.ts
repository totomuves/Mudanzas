"use server";

import { revalidatePath } from "next/cache";
import { requireSection } from "@/lib/admin";
import { CATEGORY_ICON_CHOICES } from "@/lib/restoration";

export type CategoryState = { ok?: string; error?: string };

const FALTA = "Falta correr la migración 20261211120000_tipos_servicio_hogar.sql en Supabase.";

function refresh() {
  revalidatePath("/admin/restauracion", "layout");
  revalidatePath("/restauracion", "layout");
}

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

/** Crea (sin slug) o edita (con slug) un tipo de servicio. */
export async function saveCategory(_prev: CategoryState, f: FormData): Promise<CategoryState> {
  const { supabase } = await requireSection("restauracion");
  const slug = String(f.get("slug") ?? "").trim();
  const name = String(f.get("name") ?? "").trim().slice(0, 40);
  const hint = String(f.get("hint") ?? "").trim().slice(0, 120);
  const icon = String(f.get("icon") ?? "");
  if (name.length < 2) return { error: "Escribe el nombre del tipo." };
  if (!CATEGORY_ICON_CHOICES.some((c) => c.key === icon)) return { error: "Elige un ícono." };
  const row = { name, hint, icon, active: f.get("active") === "on" };

  if (slug) {
    const { error } = await supabase.from("restoration_categories").update(row).eq("slug", slug);
    if (error) return { error: FALTA };
    refresh();
    return { ok: "Cambios guardados." };
  }

  const { data: all, error: listError } = await supabase.from("restoration_categories").select("slug, sort_order");
  if (listError) return { error: FALTA };
  const taken = new Set((all ?? []).map((c) => c.slug));
  const base = slugify(name) || "tipo";
  let newSlug = base;
  for (let i = 2; taken.has(newSlug); i++) newSlug = `${base}-${i}`;
  const sort_order = Math.max(0, ...(all ?? []).map((c) => c.sort_order)) + 1;
  const { error } = await supabase.from("restoration_categories").insert({ ...row, slug: newSlug, sort_order });
  if (error) return { error: "No se pudo crear el tipo. Intenta de nuevo." };
  refresh();
  return { ok: "Tipo creado. Ahora agrega sus trabajos en Servicios y precios." };
}

/** Sube o baja un tipo (cambia el orden en la página y el cotizador). */
export async function moveCategory(f: FormData) {
  const { supabase } = await requireSection("restauracion");
  const slug = String(f.get("slug"));
  const dir = f.get("dir") === "up" ? -1 : 1;
  const { data } = await supabase.from("restoration_categories").select("slug, sort_order").order("sort_order").order("slug");
  const list = data ?? [];
  const i = list.findIndex((c) => c.slug === slug);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await Promise.all(
    list.map((c, idx) => (c.sort_order === idx + 1 ? null : supabase.from("restoration_categories").update({ sort_order: idx + 1 }).eq("slug", c.slug))),
  );
  refresh();
}
