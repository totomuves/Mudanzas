"use client";

import { useActionState } from "react";
import { UNITS, type CategoryRow, type RestorationService } from "@/lib/restoration";
import { saveRestorationService, type ServiceState } from "./actions";

const input = "w-full rounded-xl border border-border bg-background px-3 py-2";

/** Crear o editar un trabajo (pintura, restauración, instalación…) (lo que aparece en "Precios"). */
export function ServiceForm({
  service,
  categories,
  defaultCategory,
  onDone,
}: {
  service?: RestorationService;
  categories: CategoryRow[];
  defaultCategory?: string;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState<ServiceState, FormData>(async (prev, fd) => {
    const res = await saveRestorationService(prev, fd);
    if (res.ok) onDone?.();
    return res;
  }, {});
  const uid = service?.slug ?? "nuevo";

  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      {service && <input type="hidden" name="slug" value={service.slug} />}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-sm font-bold">
            Tipo
            <select name="category" defaultValue={service?.category ?? defaultCategory ?? categories[0]?.slug} className={`${input} font-normal`}>
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}{c.active ? "" : " (oculto)"}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-sm font-bold">
            Se cobra
            <select name="unit" defaultValue={service?.unit ?? "m2"} className={`${input} font-normal`}>
              {Object.entries(UNITS).map(([k, u]) => <option key={k} value={k}>{u.label}</option>)}
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-sm font-bold">
          Nombre
          <input name="name" required maxLength={60} defaultValue={service?.name} placeholder="Pintura de cielos" className={`${input} font-normal`} />
        </label>
        <label className="block space-y-1 text-sm font-bold">
          Descripción corta
          <input name="description" maxLength={200} defaultValue={service?.description} placeholder="Cielos de departamentos y casas." className={`${input} font-normal`} />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block space-y-1 text-sm font-bold">
            Precio
            <input name="unit_price" inputMode="numeric" required defaultValue={service?.unit_price} placeholder="5500" className={`${input} font-normal`} />
          </label>
          <label className="block space-y-1 text-sm font-bold">
            Mínimo
            <input name="min_qty" type="number" min={1} max={1000} required defaultValue={service?.min_qty ?? 1} className={`${input} font-normal`} />
          </label>
          <label className="block space-y-1 text-sm font-bold">
            Días aprox.
            <input name="est_days" inputMode="decimal" required defaultValue={service ? String(service.est_days).replace(".", ",") : "1"} className={`${input} font-normal`} />
          </label>
        </div>
        <p className="text-xs text-muted">“Mínimo” es la cantidad mínima que se cobra (por ejemplo 10 m²). Con precio fijo no se usa.</p>
      </div>
      <div className="space-y-3">
        <label className="block space-y-1 text-sm font-bold" htmlFor={`includes-${uid}`}>
          Qué incluye <span className="font-normal text-muted">(uno por línea)</span>
          <textarea
            id={`includes-${uid}`}
            name="includes"
            rows={5}
            defaultValue={service?.includes.join("\n")}
            placeholder={"Protección de pisos y muebles\n2 manos de pintura"}
            className={`${input} font-normal`}
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" name="active" defaultChecked={service?.active ?? true} className="h-4 w-4 accent-[var(--brand)]" />
          Visible en la página y el cotizador
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <button disabled={pending} className="rounded-full bg-brand px-6 py-3 font-extrabold text-white disabled:opacity-60">
          {pending ? "Guardando…" : service ? "Guardar cambios" : "Crear trabajo"}
        </button>
        {state.error && <p className="text-sm font-bold text-pass">{state.error}</p>}
        {state.ok && <p className="text-sm font-bold text-accent">{state.ok}</p>}
      </div>
    </form>
  );
}
