import type { Metadata } from "next";
import { hasSupabaseEnv } from "@/lib/env";
import { requireSection } from "@/lib/admin";
import { SetupNotice } from "@/components/SetupNotice";
import type { RestorationSettings } from "@/lib/restoration";
import { RestauracionTabs } from "../Tabs";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Horarios y recargos para el hogar" };

export default async function RestauracionAjustesPage() {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const { supabase } = await requireSection("restauracion");
  const { data } = await supabase.from("restoration_settings").select("*").eq("id", 1).maybeSingle();

  return (
    <div className="space-y-6">
      <RestauracionTabs active="/admin/hogar/ajustes" />
      <div className="space-y-1">
        <h1 className="text-2xl font-black">Horarios y recargos</h1>
        <p className="text-muted">Lo que cambies aquí se aplica de inmediato en el cotizador y en la página de servicios para el hogar.</p>
      </div>
      {data ? (
        <SettingsForm settings={data as RestorationSettings} />
      ) : (
        <p className="rounded-2xl bg-brand-soft p-4 text-sm font-bold">
          No se encontró la configuración de servicios para el hogar. Revisa que esté corrida la migración 20261211100000_restauracion.sql.
        </p>
      )}
    </div>
  );
}
