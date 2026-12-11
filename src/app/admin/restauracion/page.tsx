import type { Metadata } from "next";
import Link from "next/link";
import { hasSupabaseEnv } from "@/lib/env";
import { requireSection } from "@/lib/admin";
import { formatCLP } from "@/lib/format";
import { BOOKING_STATUS, formatDay } from "@/lib/moving";
import { categoriesLabel, categoryIcon, requestCategories, UNITS, type RestorationItem } from "@/lib/restoration";
import { getAllRestorationCategories } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";
import { Icon } from "@/components/Icon";
import { setRestorationStatus } from "./actions";
import { RestauracionTabs } from "./Tabs";

export const metadata: Metadata = { title: "Agenda de restauración" };

export type RestorationRow = {
  id: string;
  day: string;
  slot_time: string;
  status: string;
  wants_painting: boolean;
  wants_restoration: boolean;
  categories?: string[];
  items: RestorationItem[];
  materials: boolean;
  address: string;
  comuna: string;
  floor: number;
  notes: string | null;
  contact_name: string;
  contact_email: string | null;
  contact_phone: string;
  estimated_price: number;
  wants_moving: boolean;
  moving_booking_id: string | null;
  source: string;
};

export default async function AdminRestauracionPage({ searchParams }: PageProps<"/admin/restauracion">) {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  const { supabase, sections } = await requireSection("restauracion");
  const sp = await searchParams;
  const showPast = sp.ver === "todas";
  const okMsg = sp.ok === "creado" ? "Trabajo creado." : sp.ok === "editado" ? "Cambios guardados." : null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });

  let q = supabase.from("restoration_requests").select("*").order("day").order("slot_time").limit(300);
  if (!showPast) q = q.gte("day", today);
  const [{ data, error }, { categories }] = await Promise.all([q, getAllRestorationCategories()]);
  const rows = (data ?? []) as RestorationRow[];
  const canMoves = sections.includes("mudanzas");

  return (
    <div className="space-y-8">
      <RestauracionTabs active="/admin/restauracion" />
      {okMsg && <p className="rounded-2xl bg-accent/12 p-4 text-sm font-bold text-accent">{okMsg}</p>}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-black">Agenda de restauración</h1>
        <div className="flex flex-wrap items-center gap-4">
          <a href={showPast ? "/admin/restauracion" : "/admin/restauracion?ver=todas"} className="text-sm font-bold text-brand">
            {showPast ? "Ver solo próximos" : "Ver también pasados"}
          </a>
          <Link href="/admin/restauracion/nueva" className="rounded-full bg-brand px-4 py-2 text-sm font-extrabold text-white hover:bg-brand-dark">
            + Nuevo trabajo
          </Link>
        </div>
      </div>

      {error ? (
        <p className="rounded-2xl bg-brand-soft p-4 text-sm font-bold">
          Falta un paso en Supabase: abre SQL Editor y corre el archivo 20261211100000_restauracion.sql.
        </p>
      ) : rows.length === 0 ? (
        <p className="text-muted">No hay trabajos agendados.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const phone = r.contact_phone.replace(/\D/g, "");
            const st = BOOKING_STATUS[r.status];
            return (
              <li key={r.id} className={`rounded-2xl border border-border bg-card p-4 ${r.status === "cancelled" ? "opacity-50" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 font-extrabold">
                      <Icon name="calendar" className="h-4 w-4" strokeWidth={2.2} />
                      {formatDay(r.day)} · {r.slot_time} hrs
                    </p>
                    <p className="flex items-center gap-1.5 text-sm">
                      <Icon name="tools" className="h-4 w-4" /> {categoriesLabel(requestCategories(r), categories)} · <b>{formatCLP(r.estimated_price)}</b>
                    </p>
                  </div>
                  <form action={setRestorationStatus} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <select name="status" defaultValue={r.status} className="rounded-lg border border-border bg-background px-2 py-1 text-sm">
                      {Object.entries(BOOKING_STATUS).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </select>
                    <button className="rounded-lg bg-foreground px-3 py-1 text-sm font-bold text-background">Guardar</button>
                  </form>
                </div>
                <ul className="mt-2 flex flex-wrap gap-1.5 text-xs font-bold">
                  {r.items.map((i) => (
                    <li key={i.slug} className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1">
                      <Icon name={categoryIcon(i.category, categories)} className="h-3.5 w-3.5" />
                      {i.name}{i.unit !== "trabajo" ? ` · ${i.qty.toLocaleString("es-CL")} ${UNITS[i.unit].short}` : ""}
                    </li>
                  ))}
                  {r.materials && <li className="rounded-full bg-brand-soft px-2.5 py-1">Ponemos materiales</li>}
                </ul>
                <div className="mt-2 grid gap-1 text-sm text-muted sm:grid-cols-2 [&>p]:flex [&>p]:gap-1.5">
                  <p><Icon name="pin" className="mt-0.5 h-4 w-4" />{r.address}, {r.comuna} (piso {r.floor})</p>
                  <p>
                    <Icon name="user" className="mt-0.5 h-4 w-4" />{r.contact_name} · {r.contact_email ? `${r.contact_email} · ` : ""}
                    <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="font-bold text-accent">WhatsApp</a>
                  </p>
                  {r.moving_booking_id ? (
                    <p className="font-bold text-foreground">
                      <Icon name="truck" className="mt-0.5 h-4 w-4" />
                      {canMoves ? (
                        <Link href={`/admin/mudanzas/${r.moving_booking_id}`} className="underline underline-offset-4">Con mudanza #{r.moving_booking_id.slice(0, 8)}</Link>
                      ) : (
                        <>Con mudanza #{r.moving_booking_id.slice(0, 8)}</>
                      )}
                    </p>
                  ) : (
                    r.wants_moving && <p className="font-bold text-foreground"><Icon name="truck" className="mt-0.5 h-4 w-4" />Quiere mudanza (aún sin reservar)</p>
                  )}
                  {r.notes && <p className="sm:col-span-2"><Icon name="note" className="mt-0.5 h-4 w-4" />{r.notes}</p>}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-muted">
                    {st?.label} · #{r.id.slice(0, 8)}{r.source === "admin" ? " · creado en el admin" : ""}
                  </p>
                  <Link href={`/admin/restauracion/${r.id}`} className="rounded-full border border-border px-3 py-1 text-sm font-bold hover:bg-surface">
                    Editar
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-muted">
        Los días sin atención (feriados, vacaciones) son los mismos de la agenda de mudanzas. Precios en{" "}
        <Link href="/admin/restauracion/servicios" className="font-bold underline underline-offset-4">Servicios y precios</Link>; bloques, cupos y WhatsApp en{" "}
        <Link href="/admin/restauracion/ajustes" className="font-bold underline underline-offset-4">Horarios y recargos</Link>.
      </p>
    </div>
  );
}
