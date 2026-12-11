"use server";

import { revalidatePath } from "next/cache";
import { requireSection } from "@/lib/admin";

export type SettingsState = { ok?: string; error?: string };

/** Número entero >= 0 desde el formulario (acepta "15.000"). */
function num(f: FormData, k: string, max: number) {
  const n = parseInt(String(f.get(k) ?? "").replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : null;
}

export async function saveRestorationSettings(_prev: SettingsState, f: FormData): Promise<SettingsState> {
  const { supabase } = await requireSection("restauracion");

  const slots = Array.from(
    new Set(f.getAll("slot_times").map((v) => String(v).trim()).filter((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v))),
  ).sort();
  if (slots.length === 0) return { error: "Agrega al menos un bloque horario." };

  const closed = f
    .getAll("closed_weekdays")
    .map((v) => parseInt(String(v), 10))
    .filter((n) => n >= 0 && n <= 6);
  if (closed.length === 7) return { error: "No puedes cerrar los 7 días de la semana." };

  const whatsappRaw = String(f.get("whatsapp") ?? "").replace(/\D/g, "");
  if (whatsappRaw && whatsappRaw.length < 8) return { error: "Revisa el número de WhatsApp." };
  const whatsapp = whatsappRaw.length === 9 && whatsappRaw.startsWith("9") ? `56${whatsappRaw}` : whatsappRaw;

  const fields = {
    crews_per_slot: num(f, "crews_per_slot", 50),
    min_notice_hours: num(f, "min_notice_hours", 24 * 30),
    booking_days_ahead: num(f, "booking_days_ahead", 365),
    materials_pct: num(f, "materials_pct", 300),
    weekend_surcharge_pct: num(f, "weekend_surcharge_pct", 300),
    min_price: num(f, "min_price", 50_000_000),
  };
  if (Object.values(fields).some((v) => v === null)) return { error: "Completa todos los números." };
  if (!fields.crews_per_slot) return { error: "Los equipos por bloque deben ser al menos 1." };
  if (!fields.booking_days_ahead) return { error: "Los días para reservar deben ser al menos 1." };

  const { error } = await supabase
    .from("restoration_settings")
    .update({ ...fields, slot_times: slots, closed_weekdays: closed, whatsapp: whatsapp || null })
    .eq("id", 1);
  if (error) return { error: "No se pudo guardar. Intenta de nuevo." };

  revalidatePath("/admin/restauracion/ajustes");
  revalidatePath("/restauracion", "layout");
  return { ok: "Ajustes guardados. Ya se aplican en el cotizador." };
}
