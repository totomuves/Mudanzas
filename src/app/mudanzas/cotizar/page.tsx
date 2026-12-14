import type { Metadata } from "next";
import { hasSupabaseEnv } from "@/lib/env";
import { getAllRestorationCategories, getMovingData, getRestorationData } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/SetupNotice";
import { GoogleReviews } from "@/components/GoogleReviews";
import { getReviews } from "@/lib/google-reviews";
import { formatDay } from "@/lib/moving";
import { categoriesLabel, requestCategories } from "@/lib/restoration";
import { QuoteWizard, type LinkedRestoration, type Slot } from "./QuoteWizard";

export const metadata: Metadata = { title: "Cotizar mudanza" };

function isoDay(d: Date) {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

export default async function CotizarPage({ searchParams }: PageProps<"/mudanzas/cotizar">) {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const sp = await searchParams;
  const { services, settings } = await getMovingData();
  if (!settings || services.length === 0) {
    return <p className="text-center text-muted">Aún no hay servicios configurados.</p>;
  }

  const supabase = await createClient();
  const today = new Date();
  const until = new Date(today.getTime() + settings.booking_days_ahead * 86400_000);
  const [{ data }, reviews, home] = await Promise.all([
    supabase.rpc("get_availability", { p_from: isoDay(today), p_to: isoDay(until) }),
    getReviews(),
    getRestorationData(),
  ]);

  // ?restauracion=<id>: viene de pedir restauración; la mudanza queda unida a esa solicitud
  let linked: LinkedRestoration | null = null;
  const rid = typeof sp.restauracion === "string" ? sp.restauracion : "";
  if (/^[0-9a-f-]{36}$/i.test(rid)) {
    const { data: r } = await supabase
      .from("restoration_requests")
      .select("*")
      .eq("id", rid)
      .maybeSingle();
    if (r && !r.moving_booking_id) {
      const { categories } = await getAllRestorationCategories();
      linked = {
        id: r.id,
        label: `solicitud de ${categoriesLabel(requestCategories(r), categories).toLowerCase()} del ${formatDay(r.day).toLowerCase()}`,
        contact_name: r.contact_name,
        contact_email: r.contact_email ?? "",
        contact_phone: r.contact_phone,
      };
    }
  }

  return (
    <div className="space-y-4">
      <QuoteWizard
        linkedRestoration={linked}
        // Tipos de "Servicios para el hogar" que se pueden sumar (solo los que tienen trabajos)
        homeCategories={home.categories.filter((c) => home.services.some((x) => x.category === c.slug))}
        services={services}
        settings={settings}
        slots={(data ?? []) as Slot[]}
        initialService={typeof sp.servicio === "string" ? sp.servicio : undefined}
      />
      {/* Mismas reseñas que en Conócenos (src/lib/google-reviews.ts) */}
      <div className="mx-auto max-w-5xl pb-24">
        <GoogleReviews data={reviews} title="Lo que dicen quienes ya se mudaron con nosotros" />
      </div>
    </div>
  );
}
