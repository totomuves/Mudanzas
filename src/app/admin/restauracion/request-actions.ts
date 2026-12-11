"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSection } from "@/lib/admin";
import { buildItems, type RestorationService } from "@/lib/restoration";

export type AdminRequestState = { error?: string };

const STATUSES = ["requested", "confirmed", "completed", "cancelled"];
const FALTA_MIGRACION = "Falta correr la migración 20261211100000_restauracion.sql en Supabase.";

/** Crea (sin id) o edita (con id) un trabajo de restauración desde el admin. No revisa cupos: el equipo decide. */
export async function saveAdminRestoration(_prev: AdminRequestState, f: FormData): Promise<AdminRequestState> {
  const { supabase, user } = await requireSection("restauracion");
  const str = (k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
  const int = (k: string, def: number) => {
    const n = parseInt(String(f.get(k) ?? "").replace(/[^\d-]/g, ""), 10);
    return Number.isFinite(n) ? n : def;
  };

  let qtys: Record<string, number> = {};
  try {
    qtys = JSON.parse(str("qtys", 4000) || "{}");
  } catch {
    return { error: "Elige al menos un trabajo." };
  }
  // El admin puede usar servicios ocultos (trabajos antiguos)
  const { data: services } = await supabase.from("restoration_services").select("*");
  const items = buildItems((services ?? []) as RestorationService[], qtys);

  const id = str("id", 40);
  const row = {
    day: str("day", 10),
    slot_time: str("slot_time", 5),
    items,
    ...(f.get("has_categories") === "1" ? { categories: Array.from(new Set(items.map((i) => i.category))) } : {}),
    wants_painting: items.some((i) => i.category === "pintura"),
    wants_restoration: items.some((i) => i.category === "restauracion"),
    materials: f.get("materials") === "on",
    address: str("address"),
    comuna: str("comuna", 60),
    floor: Math.min(40, Math.max(1, int("floor", 1))),
    notes: str("notes", 1000) || null,
    contact_name: str("contact_name", 100),
    contact_email: str("contact_email", 120).toLowerCase() || null,
    contact_phone: str("contact_phone", 30),
    estimated_price: Math.max(0, int("estimated_price", -1)),
    status: str("status", 20),
  };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.day)) return { error: "Elige el día." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.slot_time)) return { error: "Elige la hora." };
  if (items.length === 0) return { error: "Elige al menos un trabajo." };
  if (row.address.length < 3) return { error: "Completa la dirección." };
  if (row.comuna.length < 2) return { error: "Completa la comuna." };
  if (row.contact_name.length < 2) return { error: "Escribe el nombre del cliente." };
  if (row.contact_phone.replace(/\D/g, "").length < 8) return { error: "Escribe un teléfono de contacto." };
  if (row.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.contact_email)) return { error: "Revisa el correo (o déjalo vacío)." };
  if (!STATUSES.includes(row.status)) return { error: "Elige el estado." };
  if (int("estimated_price", -1) < 0) return { error: "Escribe el precio." };

  if (id) {
    const { error } = await supabase.from("restoration_requests").update(row).eq("id", id);
    if (error) {
      console.error("[admin restauracion update]", error);
      return { error: "No se pudo guardar. Intenta de nuevo." };
    }
  } else {
    const { error } = await supabase.from("restoration_requests").insert({ ...row, source: "admin", created_by: user.id });
    if (error) {
      console.error("[admin restauracion insert]", error);
      const missing = ["42P01", "PGRST205", "42501", "42703", "PGRST204"].includes(error.code ?? "");
      return { error: missing ? FALTA_MIGRACION : "No se pudo crear el trabajo. Intenta de nuevo." };
    }
  }

  revalidatePath("/admin/restauracion");
  revalidatePath("/restauracion/cotizar");
  redirect(`/admin/restauracion?ok=${id ? "editado" : "creado"}`);
}
