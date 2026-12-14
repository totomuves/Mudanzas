import type { Metadata } from "next";
import { hasSupabaseEnv } from "@/lib/env";
import { getRestorationData } from "@/lib/data";
import { getUser } from "@/lib/supabase/server";
import { formatDay } from "@/lib/moving";
import { SetupNotice } from "@/components/SetupNotice";
import { RestorationWizard, type LinkedMove, type Slot } from "./RestorationWizard";

export const metadata: Metadata = { title: "Cotizar servicios para el hogar" };

function isoDay(d: Date) {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

export default async function CotizarRestauracionPage({ searchParams }: PageProps<"/hogar/cotizar">) {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const sp = await searchParams;
  const { services, settings, categories } = await getRestorationData();
  if (!settings || services.length === 0) {
    return <p className="text-center text-muted">Aún no hay servicios para el hogar configurados.</p>;
  }

  const { supabase, user } = await getUser();
  const today = new Date();
  const until = new Date(today.getTime() + settings.booking_days_ahead * 86400_000);
  const { data } = await supabase.rpc("get_restoration_availability", { p_from: isoDay(today), p_to: isoDay(until) });

  // ?mudanza=<id>: viene de reservar una mudanza; se une a ella y se completan sus datos
  const param = typeof sp.mudanza === "string" ? sp.mudanza : "";
  let linked: LinkedMove | null = null;
  if (/^[0-9a-f-]{36}$/i.test(param) && user) {
    const { data: b } = await supabase
      .from("bookings")
      .select("id, day, slot_time, dest_address, dest_comuna, dest_floor, contact_name, contact_email, contact_phone")
      .eq("id", param)
      .maybeSingle();
    if (b) {
      linked = {
        id: b.id,
        label: `${formatDay(b.day)} · ${b.slot_time} hrs`,
        address: b.dest_address,
        comuna: b.dest_comuna,
        floor: b.dest_floor,
        contact_name: b.contact_name,
        contact_email: b.contact_email ?? "",
        contact_phone: b.contact_phone,
      };
    }
  }

  // ?tipo=pintura o ?tipos=pintura,restauracion (desde el cotizador de mudanzas)
  const wanted = [sp.tipo, sp.tipos].flatMap((v) => (typeof v === "string" ? v.split(",") : []));
  const tipos = categories.filter((c) => wanted.includes(c.slug)).map((c) => c.slug);
  const trabajo = typeof sp.trabajo === "string" ? services.find((s) => s.slug === sp.trabajo) : undefined;

  return (
    <RestorationWizard
      services={services}
      categories={categories}
      settings={settings}
      slots={(data ?? []) as Slot[]}
      initialCategories={trabajo ? [trabajo.category] : tipos}
      initialService={trabajo?.slug}
      initialMoving={param === "si"}
      linked={linked}
    />
  );
}
