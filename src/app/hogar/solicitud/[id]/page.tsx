import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasSupabaseEnv } from "@/lib/env";
import { getUser } from "@/lib/supabase/server";
import { formatCLP } from "@/lib/format";
import { BOOKING_STATUS, formatDay } from "@/lib/moving";
import { categoriesLabel, requestCategories, UNITS, type RestorationItem } from "@/lib/restoration";
import { getRestorationData } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "Tu solicitud de servicios para el hogar" };

export default async function SolicitudRestauracionPage({ params }: PageProps<"/hogar/solicitud/[id]">) {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await getUser();
  if (!user) notFound();

  const [{ data: r }, { data: settings }, { data: moving }, { categories }] = await Promise.all([
    supabase.from("restoration_requests").select("*").eq("id", id).maybeSingle(),
    supabase.from("restoration_settings").select("whatsapp").eq("id", 1).maybeSingle(),
    supabase.from("moving_settings").select("whatsapp").eq("id", 1).maybeSingle(),
    getRestorationData(),
  ]);
  if (!r) notFound();
  const st = BOOKING_STATUS[r.status];
  const wa = (settings?.whatsapp || moving?.whatsapp)?.replace(/\D/g, "");
  const waText = encodeURIComponent(
    `Hola, hice la solicitud #${String(r.id).slice(0, 8)} para el ${formatDay(r.day).toLowerCase()} a las ${r.slot_time}. Les mando fotos de lo que hay que hacer.`,
  );
  const items = (r.items ?? []) as RestorationItem[];

  return (
    <div className="mx-auto max-w-md space-y-5 text-center">
      <div className="animate-pop flex justify-center text-brand">
        <Icon name={r.status === "requested" ? "party" : st.icon} className="h-16 w-16" strokeWidth={1.4} />
      </div>
      <h1 className="text-3xl font-black">{r.status === "requested" ? "¡Solicitud recibida!" : `Solicitud ${st.label.toLowerCase()}`}</h1>
      {r.status === "requested" && (
        <p className="text-muted">Te escribiremos por WhatsApp para confirmar. Si nos mandas fotos de lo que hay que hacer, el precio queda más exacto.</p>
      )}
      <div className="space-y-1.5 rounded-card bg-surface p-4 text-left text-sm [&>p]:flex [&>p]:items-start [&>p]:gap-2">
        <p className="font-extrabold">
          <Icon name="brush" className="h-5 w-5" /> {categoriesLabel(requestCategories(r), categories)}
        </p>
        <p><Icon name="calendar" className="mt-0.5 h-4 w-4" /><span className="first-letter:uppercase">{formatDay(r.day)} · {r.slot_time} hrs</span></p>
        <p><Icon name="pin" className="mt-0.5 h-4 w-4" />{r.address}, {r.comuna}</p>
        <ul className="space-y-0.5 py-1 pl-6 text-muted">
          {items.map((i) => (
            <li key={i.slug}>
              {i.name}
              {i.unit !== "trabajo" ? ` · ${i.qty.toLocaleString("es-CL")} ${UNITS[i.unit].short}` : ""}
            </li>
          ))}
        </ul>
        {r.moving_booking_id && (
          <p><Icon name="truck" className="mt-0.5 h-4 w-4" />Unida a tu mudanza #{String(r.moving_booking_id).slice(0, 8)}</p>
        )}
        <p className="pt-2 text-base font-black">Total estimado: {formatCLP(r.estimated_price)}</p>
        <p className="text-xs text-muted">Solicitud #{String(r.id).slice(0, 8)} · {st.label}</p>
      </div>
      <div className="flex flex-col gap-2">
        {wa && (
          <a href={`https://wa.me/${wa}?text=${waText}`} target="_blank" rel="noreferrer" className="rounded-full bg-[#25d366] py-3 font-extrabold text-white">
            Mandar fotos por WhatsApp
          </a>
        )}
        {r.moving_booking_id ? (
          <Link href={`/mudanzas/reserva/${r.moving_booking_id}`} className="rounded-full border-2 border-border py-3 font-extrabold">
            Ver mi mudanza
          </Link>
        ) : (
          <Link href={`/mudanzas/cotizar?restauracion=${r.id}`} className="rounded-full border-2 border-border py-3 font-extrabold">
            ¿También te cambias de casa? Cotiza la mudanza
          </Link>
        )}
        <Link href="/descubrir" className="py-2 text-sm font-bold text-muted underline underline-offset-4">
          Mientras tanto, mira la tienda
        </Link>
      </div>
    </div>
  );
}
