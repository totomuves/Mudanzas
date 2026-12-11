"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { COMUNAS } from "@/lib/comunas";
import { formatCLP } from "@/lib/format";
import { BOOKING_STATUS } from "@/lib/moving";
import { Icon } from "@/components/Icon";
import {
  buildItems,
  clampQty,
  computeRestorationQuote,
  iconOf,
  UNITS,
  type CategoryRow,
  type RestorationItem,
  type RestorationService,
  type RestorationSettings,
} from "@/lib/restoration";
import { saveAdminRestoration, type AdminRequestState } from "./request-actions";

const input = "w-full rounded-xl border border-border bg-background px-3 py-2";

export type RequestValues = {
  id?: string;
  day: string;
  slot_time: string;
  items: RestorationItem[];
  materials: boolean;
  address: string;
  comuna: string;
  floor: number;
  notes: string | null;
  contact_name: string;
  contact_email: string | null;
  contact_phone: string;
  estimated_price: number | null;
  status: string;
};

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1 text-sm font-bold">
      <span>{text}</span>
      {children}
    </label>
  );
}

/** Formulario del admin para crear o editar un trabajo de restauración. Sugiere el precio con las reglas del cotizador. */
export function RequestForm({
  values,
  services,
  categories,
  categoriesReady = false,
  settings,
}: {
  values: RequestValues;
  services: RestorationService[];
  categories: CategoryRow[];
  /** true si ya existe la tabla de tipos (migración 20261211120000) */
  categoriesReady?: boolean;
  settings: RestorationSettings | null;
}) {
  const [state, action, pending] = useActionState<AdminRequestState, FormData>(saveAdminRestoration, {});
  const [v, setV] = useState(values);
  const [qtys, setQtys] = useState<Record<string, number>>(() => Object.fromEntries(values.items.map((i) => [i.slug, i.qty])));
  const [price, setPrice] = useState(values.estimated_price === null ? "" : String(values.estimated_price));
  const text = (k: keyof RequestValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((d) => ({ ...d, [k]: e.target.value }));

  const suggested = useMemo(() => {
    if (!settings) return null;
    const items = buildItems(services, qtys);
    if (items.length === 0) return null;
    return computeRestorationQuote({ items, materials: v.materials, day: v.day || null }, settings).total;
  }, [services, settings, qtys, v.materials, v.day]);

  const slotOptions = Array.from(new Set([...(settings?.slot_times ?? []), ...(values.slot_time ? [values.slot_time] : [])])).sort();

  return (
    <form action={action} className="space-y-6">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <input type="hidden" name="qtys" value={JSON.stringify(qtys)} />
      {categoriesReady && <input type="hidden" name="has_categories" value="1" />}
      <datalist id="comunas">
        {COMUNAS.map((c) => <option key={c} value={c} />)}
      </datalist>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-6">
        <h2 className="text-lg font-black">Fecha y estado</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Label text="Día">
            <input type="date" name="day" value={v.day} onChange={text("day")} required className={`${input} font-normal`} />
          </Label>
          <Label text="Hora">
            <input type="time" name="slot_time" list="bloques" value={v.slot_time} onChange={text("slot_time")} required className={`${input} font-normal`} />
            <datalist id="bloques">
              {slotOptions.map((t) => <option key={t} value={t} />)}
            </datalist>
          </Label>
          <Label text="Estado">
            <select name="status" value={v.status} onChange={text("status")} className={`${input} font-normal`}>
              {Object.entries(BOOKING_STATUS).map(([k, s]) => (
                <option key={k} value={k}>{s.label}</option>
              ))}
            </select>
          </Label>
        </div>
        {slotOptions.length > 0 && (
          <p className="text-xs text-muted">Bloques configurados: {settings?.slot_times.join(", ")}. Puedes poner otra hora; desde el admin no se revisan cupos.</p>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-6">
        <h2 className="text-lg font-black">Trabajos</h2>
        <div className="grid gap-6 md:grid-cols-2">
          {categories.map((c) => (
            <div key={c.slug} className="space-y-2">
              <p className="flex items-center gap-1.5 font-extrabold"><Icon name={iconOf(c.icon)} className="h-4 w-4" />{c.name}{c.active ? "" : " (oculto)"}</p>
              <ul className="space-y-2">
                {services.filter((s) => s.category === c.slug).map((s) => {
                  const on = qtys[s.slug] !== undefined;
                  return (
                    <li key={s.slug} className="flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() =>
                          setQtys((q) => {
                            const next = { ...q };
                            if (on) delete next[s.slug];
                            else next[s.slug] = clampQty(s, s.min_qty);
                            return next;
                          })
                        }
                        className="h-4 w-4 accent-[var(--brand)]"
                      />
                      <span className="flex-1">
                        <span className="font-bold">{s.name}</span>{s.active ? "" : " (oculto)"}
                        <span className="block text-xs text-muted">{formatCLP(s.unit_price)} {UNITS[s.unit].label}</span>
                      </span>
                      {on && s.unit !== "trabajo" && (
                        <span className="flex items-center gap-1">
                          <input
                            inputMode="numeric"
                            value={qtys[s.slug]}
                            onChange={(e) => setQtys((q) => ({ ...q, [s.slug]: Number(e.target.value.replace(/\D/g, "")) || 0 }))}
                            onBlur={() => setQtys((q) => ({ ...q, [s.slug]: clampQty(s, q[s.slug]) }))}
                            aria-label={UNITS[s.unit].qty}
                            className="w-16 rounded-lg border border-border px-2 py-1 text-center"
                          />
                          <span className="text-xs text-muted">{UNITS[s.unit].short}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" name="materials" checked={v.materials} onChange={(e) => setV((d) => ({ ...d, materials: e.target.checked }))} className="h-4 w-4 accent-[var(--brand)]" />
          Nosotros ponemos pintura y materiales
        </label>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-6">
        <h2 className="text-lg font-black">Lugar y cliente</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Label text="Dirección">
            <input name="address" value={v.address} onChange={text("address")} required placeholder="Calle 123, depto 45" className={`${input} font-normal`} />
          </Label>
          <Label text="Comuna">
            <input name="comuna" list="comunas" value={v.comuna} onChange={text("comuna")} required className={`${input} font-normal`} />
          </Label>
          <Label text="Piso">
            <input name="floor" type="number" min={1} max={40} value={v.floor} onChange={(e) => setV((d) => ({ ...d, floor: Number(e.target.value) }))} className={`${input} font-normal`} />
          </Label>
          <Label text="Nombre">
            <input name="contact_name" value={v.contact_name} onChange={text("contact_name")} required className={`${input} font-normal`} />
          </Label>
          <Label text="Teléfono">
            <input name="contact_phone" inputMode="tel" value={v.contact_phone} onChange={text("contact_phone")} required placeholder="+56 9 1234 5678" className={`${input} font-normal`} />
          </Label>
          <Label text="Correo (opcional)">
            <input name="contact_email" type="email" value={v.contact_email ?? ""} onChange={text("contact_email")} className={`${input} font-normal`} />
          </Label>
        </div>
        <Label text="Notas">
          <textarea name="notes" rows={3} value={v.notes ?? ""} onChange={text("notes")} placeholder="Colores, estado de los muebles, humedad, accesos…" className={`${input} font-normal`} />
        </Label>
      </section>

      <section className="space-y-3 rounded-2xl bg-brand-soft p-4 md:p-6">
        <h2 className="text-lg font-black">Precio</h2>
        <div className="flex flex-wrap items-end gap-3">
          <Label text="Precio acordado">
            <div className="flex items-center rounded-xl border border-border bg-background pl-3">
              <span className="text-muted">$</span>
              <input name="estimated_price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} required className="w-40 bg-transparent px-2 py-2 font-normal outline-none" />
            </div>
          </Label>
          {suggested !== null && (
            <div className="pb-1 text-sm">
              <p className="text-muted">Según el cotizador: <b className="text-foreground">{formatCLP(suggested)}</b></p>
              {String(suggested) !== price.replace(/\D/g, "") && (
                <button type="button" onClick={() => setPrice(String(suggested))} className="font-bold text-brand underline underline-offset-4">
                  Usar este precio
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-full bg-brand px-6 py-3 font-extrabold text-white disabled:opacity-60">
          {pending ? "Guardando…" : v.id ? "Guardar cambios" : "Crear trabajo"}
        </button>
        <Link href="/admin/restauracion" className="rounded-full px-4 py-3 font-bold text-muted hover:text-foreground">Cancelar</Link>
        {state.error && <p className="text-sm font-bold text-pass">{state.error}</p>}
      </div>
    </form>
  );
}
