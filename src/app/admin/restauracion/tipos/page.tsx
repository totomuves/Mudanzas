import type { Metadata } from "next";
import { hasSupabaseEnv } from "@/lib/env";
import { requireSection } from "@/lib/admin";
import { getAllRestorationCategories } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";
import { RestauracionTabs } from "../Tabs";
import { CategoryForm } from "./CategoryForm";
import { CategoryItem } from "./CategoryItem";

export const metadata: Metadata = { title: "Tipos de servicio" };

export default async function TiposServicioPage() {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const { supabase } = await requireSection("restauracion");
  const [{ categories, missing }, { data: services }] = await Promise.all([
    getAllRestorationCategories(),
    supabase.from("restoration_services").select("category"),
  ]);
  const count = (slug: string) => (services ?? []).filter((s) => s.category === slug).length;

  return (
    <div className="space-y-6">
      <RestauracionTabs active="/admin/restauracion/tipos" />
      <div className="space-y-1">
        <h1 className="text-2xl font-black">Tipos de servicio</h1>
        <p className="text-muted">
          Son los grupos que el cliente elige al cotizar (puede elegir uno o varios), por ejemplo Pintura, Restauración o Instalaciones y armado.
          Para que un tipo deje de aparecer, desmarca “Visible”: sus trabajos también se esconden, pero no se borra nada.
        </p>
      </div>
      {missing ? (
        <p className="rounded-2xl bg-brand-soft p-4 text-sm font-bold">
          Falta un paso en Supabase: abre SQL Editor y corre el archivo 20261211120000_tipos_servicio_hogar.sql.
        </p>
      ) : (
        <>
          <ul className="space-y-3">
            {categories.map((c, i) => (
              <CategoryItem key={c.slug} category={c} count={count(c.slug)} first={i === 0} last={i === categories.length - 1} />
            ))}
          </ul>
          <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-6">
            <h2 className="text-lg font-black">Nuevo tipo</h2>
            <CategoryForm key={categories.length} />
          </section>
        </>
      )}
    </div>
  );
}
