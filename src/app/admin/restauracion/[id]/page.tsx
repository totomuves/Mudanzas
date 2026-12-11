import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasSupabaseEnv } from "@/lib/env";
import { requireSection } from "@/lib/admin";
import { getAllRestorationCategories } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";
import { formatDay } from "@/lib/moving";
import type { RestorationService, RestorationSettings } from "@/lib/restoration";
import { Icon } from "@/components/Icon";
import { RestauracionTabs } from "../Tabs";
import { RequestForm, type RequestValues } from "../RequestForm";

export const metadata: Metadata = { title: "Editar trabajo de restauración" };

export default async function EditarRestauracionPage({ params }: PageProps<"/admin/restauracion/[id]">) {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, sections } = await requireSection("restauracion");
  const [{ data: request }, { data: services }, { data: settings }, cats] = await Promise.all([
    supabase.from("restoration_requests").select("*").eq("id", id).maybeSingle(),
    supabase.from("restoration_services").select("*").order("sort_order"),
    supabase.from("restoration_settings").select("*").eq("id", 1).maybeSingle(),
    getAllRestorationCategories(),
  ]);
  if (!request) notFound();

  // Mudanza unida (si la hay)
  const { data: move } = request.moving_booking_id
    ? await supabase.from("bookings").select("id, day, slot_time, origin_comuna, dest_comuna, status").eq("id", request.moving_booking_id).maybeSingle()
    : { data: null };

  return (
    <div className="space-y-6">
      <RestauracionTabs active="/admin/restauracion" />
      <div className="space-y-1">
        <h1 className="text-2xl font-black">Editar trabajo</h1>
        <p className="text-sm text-muted">
          #{id.slice(0, 8)} · {request.source === "admin" ? "creado desde el admin" : "pedido en la web"}
        </p>
      </div>
      {move && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-4 text-sm">
          <Icon name="truck" className="h-5 w-5" />
          <span className="flex-1">
            <b>Con mudanza</b> el {formatDay(move.day).toLowerCase()} a las {move.slot_time} · {move.origin_comuna} → {move.dest_comuna}
          </span>
          {sections.includes("mudanzas") && (
            <Link href={`/admin/mudanzas/${move.id}`} className="rounded-full border border-border px-3 py-1 font-bold hover:bg-background">Ver mudanza</Link>
          )}
        </div>
      )}
      <RequestForm
        services={(services ?? []) as RestorationService[]}
        categories={cats.categories}
        categoriesReady={!cats.missing}
        settings={settings as RestorationSettings | null}
        values={request as RequestValues}
      />
    </div>
  );
}
