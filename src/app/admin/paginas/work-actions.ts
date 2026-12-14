"use server";

import { revalidatePath } from "next/cache";
import { requireSection } from "@/lib/admin";
import { isHogarPage, type PhotoPage } from "@/lib/types";

export type WorkState = { ok?: string; error?: string };

const STORAGE_PREFIX = "/storage/v1/object/public/products/";
const FALTA_TABLA = "Falta crear la tabla: corre la migración 20261116130000_trabajos_mudanzas.sql en Supabase.";
const FALTA_PAGINA = "Para poner fotos en la página Mudanzas falta correr la migración 20261116140000_banners_paginas.sql en Supabase.";

const WORK_PAGES: PhotoPage[] = ["conocenos", "mudanzas", "restauracion", "hogar_conocenos", "hogar_equipo"];

/** Página de la galería (conocenos por defecto) */
function pageOf(formData: FormData): PhotoPage {
  const p = String(formData.get("page") ?? "") as PhotoPage;
  return WORK_PAGES.includes(p) ? p : "conocenos";
}

/** Las fotos de las páginas del hogar las maneja esa sección; las demás, Mudanzas. */
function requireWorks(formData: FormData) {
  return requireSection(isHogarPage(pageOf(formData)) ? "restauracion" : "mudanzas");
}

function text(formData: FormData, name: string, max: number) {
  return String(formData.get(name) ?? "").trim().slice(0, max);
}

/** Ruta dentro del bucket (solo fotos de trabajos/) */
function workPath(url: string | null) {
  if (!url) return null;
  const i = url.indexOf(STORAGE_PREFIX);
  if (i < 0) return null;
  const path = decodeURIComponent(url.slice(i + STORAGE_PREFIX.length).split("?")[0]);
  return path.startsWith("trabajos/") ? path : null;
}

function refresh() {
  revalidatePath("/mudanzas");
  revalidatePath("/mudanzas/conocenos");
  revalidatePath("/hogar");
  revalidatePath("/hogar/conocenos");
  revalidatePath("/admin/paginas");
}

export async function addWork(_prev: WorkState, formData: FormData): Promise<WorkState> {
  const { supabase } = await requireWorks(formData);
  const imageUrl = text(formData, "image_url", 500);
  if (!imageUrl) return { error: "Sube una foto." };
  const page = pageOf(formData);
  const { data: last } = await supabase
    .from("moving_works")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("moving_works").insert({
    // Sin la migración de páginas no existe la columna: las fotos de Conócenos se guardan igual
    ...(page !== "conocenos" ? { page } : {}),
    image_url: imageUrl,
    title: text(formData, "title", 80) || null,
    caption: text(formData, "caption", 140) || null,
    sort_order: (last?.sort_order ?? -1) + 1,
  });
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return { error: FALTA_TABLA };
    if (error.code === "23514" && page.startsWith("hogar_")) return { error: "Falta correr la migración 20261214100000_hogar_conocenos.sql en Supabase." };
    if (error.code === "42703" || error.code === "PGRST204") return { error: FALTA_PAGINA };
    return { error: "No se pudo guardar. Intenta de nuevo." };
  }
  refresh();
  return { ok: "Foto agregada." };
}

export async function toggleWork(formData: FormData) {
  const { supabase } = await requireWorks(formData);
  await supabase.from("moving_works").update({ active: formData.get("active") === "1" }).eq("id", String(formData.get("id")));
  refresh();
}

export async function deleteWork(formData: FormData) {
  const { supabase } = await requireWorks(formData);
  const id = String(formData.get("id"));
  const { data } = await supabase.from("moving_works").select("image_url").eq("id", id).maybeSingle();
  await supabase.from("moving_works").delete().eq("id", id);
  const path = workPath(data?.image_url ?? null);
  if (path) await supabase.storage.from("products").remove([path]);
  refresh();
}

/** Sube o baja una foto en el orden de la galería de su página (la primera sale grande). */
export async function moveWork(formData: FormData) {
  const { supabase } = await requireWorks(formData);
  const id = String(formData.get("id"));
  const dir = formData.get("dir") === "up" ? -1 : 1;
  const query = () => supabase.from("moving_works").select("id, sort_order").order("sort_order").order("created_at");
  let res = await query().eq("page", pageOf(formData));
  if (res.error) res = await query();
  const list = res.data ?? [];
  const i = list.findIndex((w) => w.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await Promise.all(
    list.map((w, idx) => (w.sort_order === idx ? null : supabase.from("moving_works").update({ sort_order: idx }).eq("id", w.id))),
  );
  refresh();
}
