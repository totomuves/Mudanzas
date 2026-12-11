"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getRestorationData } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { COMUNAS } from "@/lib/comunas";
import {
  buildItems,
  computeRestorationQuote,
  type RestorationService,
  type RestorationSettings,
} from "@/lib/restoration";

export type RequestState = { error?: string };

export async function createRestorationRequest(_prev: RequestState, f: FormData): Promise<RequestState> {
  const str = (k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
  const bool = (k: string) => f.get(k) === "true" || f.get(k) === "on";

  let qtys: Record<string, number> = {};
  try {
    const raw = JSON.parse(str("qtys", 4000) || "{}");
    if (raw && typeof raw === "object") qtys = raw;
  } catch {
    return { error: "Elige al menos un trabajo." };
  }

  const input = {
    day: str("day", 10),
    slot_time: str("slot_time", 5),
    address: str("address"),
    comuna: str("comuna", 60),
    floor: Math.min(40, Math.max(1, parseInt(str("floor", 3), 10) || 1)),
    materials: bool("materials"),
    notes: str("notes", 1000),
    contact_name: str("contact_name", 100),
    contact_email: str("contact_email", 120).toLowerCase(),
    contact_phone: str("contact_phone", 30),
    wants_moving: bool("wants_moving"),
    moving_booking_id: /^[0-9a-f-]{36}$/i.test(str("moving_booking_id", 40)) ? str("moving_booking_id", 40) : "",
  };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day) || !input.slot_time) return { error: "Elige día y hora." };
  if (input.address.length < 4) return { error: "Completa la dirección." };
  if (!(COMUNAS.includes(input.comuna) || input.comuna === "Otra")) return { error: "Elige la comuna." };
  if (input.contact_name.length < 2) return { error: "Escribe tu nombre." };
  if (input.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contact_email)) return { error: "Revisa tu correo." };
  if (input.contact_phone.replace(/\D/g, "").length < 8) return { error: "Escribe un teléfono de contacto." };

  const supabase = await createClient();
  const { services, settings } = await getRestorationData();
  if (services.length === 0 || !settings) return { error: "El servicio aún no está disponible. Escríbenos por WhatsApp." };

  // El precio se recalcula en el servidor con los precios guardados
  const items = buildItems(services as RestorationService[], qtys);
  if (items.length === 0) return { error: "Elige al menos un trabajo." };
  input.materials = input.materials && items.some((i) => i.category === "pintura" || i.category === "restauracion");
  const { total } = computeRestorationQuote({ items, materials: input.materials, day: input.day }, settings as RestorationSettings);

  let {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const { data } = await supabase.auth.signInAnonymously();
    user = data.user;
  }

  const { data: id, error } = await createAdminClient().rpc("create_restoration_request", {
    p: {
      ...input,
      wants_moving: input.wants_moving && !input.moving_booking_id,
      categories: Array.from(new Set(items.map((i) => i.category))),
      wants_painting: items.some((i) => i.category === "pintura"),
      wants_restoration: items.some((i) => i.category === "restauracion"),
      items,
      user_id: user?.id ?? "",
      estimated_price: total,
    },
  });
  if (error) {
    console.error("[restauracion]", error);
    return { error: "No pudimos guardar tu solicitud. Intenta de nuevo." };
  }
  if (!id) return { error: "¡Se acaba de ocupar ese horario! Elige otro, por favor." };

  // Si también quiere mudanza, sigue al cotizador de mudanzas con esta solicitud unida
  if (input.wants_moving && !input.moving_booking_id) redirect(`/mudanzas/cotizar?restauracion=${id}`);
  redirect(`/restauracion/solicitud/${id}`);
}
