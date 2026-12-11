import type { Metadata } from "next";
import { hasSupabaseEnv } from "@/lib/env";
import { requireSection } from "@/lib/admin";
import { getAllRestorationCategories } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";
import type { RestorationService, RestorationSettings } from "@/lib/restoration";
import { RestauracionTabs } from "../Tabs";
import { RequestForm } from "../RequestForm";

export const metadata: Metadata = { title: "Nuevo trabajo de restauración" };

export default async function NuevaRestauracionPage() {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const { supabase } = await requireSection("restauracion");
  const [{ data: services }, { data: settings }, cats] = await Promise.all([
    supabase.from("restoration_services").select("*").order("sort_order"),
    supabase.from("restoration_settings").select("*").eq("id", 1).maybeSingle(),
    getAllRestorationCategories(),
  ]);
  const s = settings as RestorationSettings | null;

  return (
    <div className="space-y-6">
      <RestauracionTabs active="/admin/restauracion/nueva" />
      <div className="space-y-1">
        <h1 className="text-2xl font-black">Nuevo trabajo</h1>
        <p className="text-muted">Para trabajos que llegan por teléfono, WhatsApp o en persona. Queda en la agenda igual que los de la web.</p>
      </div>
      <RequestForm
        services={(services ?? []) as RestorationService[]}
        categories={cats.categories}
        categoriesReady={!cats.missing}
        settings={s}
        values={{
          day: "",
          slot_time: s?.slot_times[0] ?? "09:00",
          items: [],
          materials: false,
          address: "",
          comuna: "",
          floor: 1,
          notes: "",
          contact_name: "",
          contact_email: "",
          contact_phone: "",
          estimated_price: null,
          status: "confirmed",
        }}
      />
    </div>
  );
}
