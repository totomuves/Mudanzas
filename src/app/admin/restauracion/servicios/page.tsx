import type { Metadata } from "next";
import { hasSupabaseEnv } from "@/lib/env";
import { requireSection } from "@/lib/admin";
import { SetupNotice } from "@/components/SetupNotice";
import { Icon } from "@/components/Icon";
import { CATEGORIES, type RestorationService } from "@/lib/restoration";
import { RestauracionTabs } from "../Tabs";
import { ServiceForm } from "./ServiceForm";
import { ServiceItem } from "./ServiceItem";

export const metadata: Metadata = { title: "Servicios y precios de restauración" };

export default async function RestauracionServiciosPage() {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const { supabase } = await requireSection("restauracion");
  const { data, error } = await supabase.from("restoration_services").select("*").order("sort_order").order("slug");
  const services = (data ?? []) as RestorationService[];

  return (
    <div className="space-y-6">
      <RestauracionTabs active="/admin/restauracion/servicios" />
      <div className="space-y-1">
        <h1 className="text-2xl font-black">Servicios y precios</h1>
        <p className="text-muted">
          Son las tarjetas de precios de la página de restauración y las opciones del cotizador, separadas en Pintura y Restauración. Para que un
          trabajo deje de aparecer, desmarca “Visible” (no se borra, así los trabajos antiguos siguen mostrándolo).
        </p>
      </div>
      {error && (
        <p className="rounded-2xl bg-brand-soft p-4 text-sm font-bold">Falta un paso en Supabase: abre SQL Editor y corre el archivo 20261211100000_restauracion.sql.</p>
      )}

      {CATEGORIES.map((c) => {
        const list = services.filter((s) => s.category === c.key);
        return (
          <section key={c.key} className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-black"><Icon name={c.icon} className="h-5 w-5" />{c.label}</h2>
            {list.length === 0 ? (
              <p className="text-sm text-muted">Sin trabajos todavía.</p>
            ) : (
              <ul className="space-y-3">
                {list.map((s, i) => (
                  <ServiceItem key={s.slug} service={s} first={i === 0} last={i === list.length - 1} />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {!error && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-6">
          <h2 className="text-lg font-black">Nuevo trabajo</h2>
          <ServiceForm key={services.length} />
        </section>
      )}
    </div>
  );
}
