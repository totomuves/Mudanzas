"use client";

import { useActionState, useMemo, useState } from "react";
import { COMUNAS } from "@/lib/comunas";
import { formatCLP } from "@/lib/format";
import { formatDay, isSaturday } from "@/lib/moving";
import { Icon } from "@/components/Icon";
import {
  buildItems,
  categoriesLabel,
  clampQty,
  computeRestorationQuote,
  iconOf,
  UNITS,
  type CategoryRow,
  type RestorationCategory,
  type RestorationService,
  type RestorationSettings,
} from "@/lib/restoration";
import { createRestorationRequest, type RequestState } from "./actions";

export type Slot = { day: string; slot_time: string; remaining: number };
/** Mudanza ya reservada a la que se une esta solicitud */
export type LinkedMove = {
  id: string;
  label: string;
  address: string;
  comuna: string;
  floor: number;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
};

const STEPS = ["Servicio", "Trabajos", "Lugar", "Fecha", "Contacto"];

export function RestorationWizard({
  services,
  categories,
  settings,
  slots,
  initialCategories = [],
  initialService,
  initialMoving,
  linked,
}: {
  services: RestorationService[];
  categories: CategoryRow[];
  settings: RestorationSettings;
  slots: Slot[];
  initialCategories?: RestorationCategory[];
  initialService?: string;
  initialMoving?: boolean;
  linked: LinkedMove | null;
}) {
  const [state, action, pending] = useActionState<RequestState, FormData>(createRestorationRequest, {});
  const available = categories.filter((c) => services.some((s) => s.category === c.slug));
  const [cats, setCats] = useState<RestorationCategory[]>(
    initialCategories.length ? initialCategories : available.length === 1 ? [available[0].slug] : [],
  );
  const [qtys, setQtys] = useState<Record<string, number>>(() => {
    const s = services.find((x) => x.slug === initialService);
    return s ? { [s.slug]: clampQty(s, s.min_qty) } : {};
  });
  // Si ya viene con tipos elegidos (desde mudanzas o un link), parte en los trabajos
  const [step, setStep] = useState(initialService || initialCategories.length ? 1 : 0);
  const [f, setF] = useState({
    wants_moving: Boolean(initialMoving),
    address: linked?.address ?? "",
    comuna: linked?.comuna ?? "",
    floor: linked?.floor ?? 1,
    materials: false,
    notes: "",
    day: "",
    slot_time: "",
    contact_name: linked?.contact_name ?? "",
    contact_email: linked?.contact_email ?? "",
    contact_phone: linked?.contact_phone ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  // Solo cuentan los trabajos de las categorías elegidas
  const chosen = useMemo(() => {
    const out: Record<string, number> = {};
    for (const s of services) if (cats.includes(s.category) && qtys[s.slug] !== undefined) out[s.slug] = qtys[s.slug];
    return out;
  }, [services, cats, qtys]);
  const items = buildItems(services, chosen);
  // "Ustedes ponen materiales" solo aplica a pintura y restauración
  const materialsAllowed = cats.some((c) => c === "pintura" || c === "restauracion");
  const materials = f.materials && materialsAllowed;
  const quote = computeRestorationQuote({ items, materials, day: f.day || null }, settings);

  const toggleCat = (c: RestorationCategory) => setCats((xs) => (xs.includes(c) ? xs.filter((x) => x !== c) : [...xs, c]));
  const toggleItem = (s: RestorationService) =>
    setQtys((q) => {
      const next = { ...q };
      if (next[s.slug] !== undefined) delete next[s.slug];
      else next[s.slug] = clampQty(s, s.min_qty);
      return next;
    });

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    slots.forEach((s) => map.set(s.day, [...(map.get(s.day) ?? []), s]));
    return [...map.entries()];
  }, [slots]);
  const daySlots = days.find(([d]) => d === f.day)?.[1] ?? [];

  const canNext = [
    cats.length > 0,
    items.length > 0,
    f.address.length >= 4 && Boolean(f.comuna),
    Boolean(f.day && f.slot_time),
    true,
  ][step];

  const input = "w-full rounded-xl border border-border bg-card px-4 py-3";
  const hidden = { ...f, materials, qtys: JSON.stringify(chosen), moving_booking_id: linked?.id ?? "" };

  return (
    <form action={action} className="mx-auto max-w-2xl space-y-6 pb-24">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={String(v)} />
      ))}

      <div>
        <h1 className="text-3xl font-black">Cotiza tu trabajo</h1>
        {linked && (
          <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-accent">
            <Icon name="truck" className="h-4 w-4" strokeWidth={2.2} />Se une a tu mudanza del {linked.label.toLowerCase()}
          </p>
        )}
        <ol className="mt-3 flex gap-1">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <button
                type="button"
                onClick={() => i < step && setStep(i)}
                className={`h-1.5 w-full rounded-full ${i <= step ? "bg-brand" : "bg-border"}`}
                aria-label={s}
              />
              <span className={`hidden text-xs font-bold sm:block ${i === step ? "text-foreground" : "text-muted"}`}>{s}</span>
            </li>
          ))}
        </ol>
      </div>

      {step === 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold">¿Qué necesitas?</h2>
          <p className="-mt-2 text-sm text-muted">Puedes elegir uno o varios.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {available.map((c) => {
              const on = cats.includes(c.slug);
              return (
                <button
                  key={c.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCat(c.slug)}
                  className={`relative rounded-card border-2 p-4 text-left ${on ? "border-foreground bg-surface" : "border-border bg-background"}`}
                >
                  <Icon name={iconOf(c.icon)} className="h-7 w-7" strokeWidth={1.6} />
                  <span className="mt-1 block font-extrabold">{c.name}</span>
                  <span className="block text-sm text-muted">{c.hint}</span>
                  <span className={`absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border-2 ${on ? "border-foreground bg-foreground text-background" : "border-border"}`}>
                    {on && <Icon name="check" className="h-4 w-4" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
          {!linked && (
            <label className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <input type="checkbox" className="mt-1" checked={f.wants_moving} onChange={(e) => set("wants_moving", e.target.checked)} />
              <span>
                <span className="flex items-center gap-1.5 font-bold"><Icon name="truck" className="h-4 w-4" strokeWidth={2.2} />También necesito mudanza</span>
                <span className="text-sm text-muted">Al terminar te llevamos a cotizar la mudanza y quedan unidas.</span>
              </span>
            </label>
          )}
        </section>
      )}

      {step === 1 && (
        <section className="space-y-6">
          {available.filter((c) => cats.includes(c.slug)).map((c) => (
            <div key={c.slug} className="space-y-3">
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                <Icon name={iconOf(c.icon)} className="h-5 w-5" strokeWidth={2} />{c.name}
              </h2>
              <ul className="space-y-2">
                {services.filter((s) => s.category === c.slug).map((s) => {
                  const on = qtys[s.slug] !== undefined;
                  const step10 = s.unit === "m2" ? 5 : 1;
                  return (
                    <li key={s.slug} className={`rounded-2xl border-2 p-4 ${on ? "border-foreground bg-surface" : "border-border bg-card"}`}>
                      <label className="flex cursor-pointer items-start gap-3">
                        <input type="checkbox" className="mt-1" checked={on} onChange={() => toggleItem(s)} />
                        <span className="flex-1">
                          <span className="block font-bold">{s.name}</span>
                          <span className="block text-sm text-muted">{s.description}</span>
                        </span>
                        <span className="text-right text-sm font-bold">
                          {formatCLP(s.unit_price)}
                          <span className="block text-xs font-normal text-muted">{UNITS[s.unit].label}</span>
                        </span>
                      </label>
                      {on && s.unit !== "trabajo" && (
                        <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                          <span className="text-sm font-bold">
                            {UNITS[s.unit].qty}
                            {s.min_qty > 1 && <span className="block text-xs font-normal text-muted">Mínimo {s.min_qty}</span>}
                          </span>
                          <span className="flex items-center gap-2">
                            <button type="button" className="h-9 w-9 rounded-full border border-border text-lg font-black" onClick={() => setQtys((q) => ({ ...q, [s.slug]: clampQty(s, q[s.slug] - step10) }))}>−</button>
                            <input
                              inputMode="numeric"
                              aria-label={UNITS[s.unit].qty}
                              value={qtys[s.slug]}
                              onChange={(e) => setQtys((q) => ({ ...q, [s.slug]: Number(e.target.value.replace(/\D/g, "")) || 0 }))}
                              onBlur={() => setQtys((q) => ({ ...q, [s.slug]: clampQty(s, q[s.slug]) }))}
                              className="w-16 rounded-xl border border-border bg-background px-2 py-1.5 text-center font-black"
                            />
                            <button type="button" className="h-9 w-9 rounded-full border border-border text-lg font-black" onClick={() => setQtys((q) => ({ ...q, [s.slug]: clampQty(s, q[s.slug] + step10) }))}>+</button>
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {cats.includes("pintura") && (
            <p className="flex gap-2 text-xs text-muted"><Icon name="ruler" className="h-4 w-4" />Para calcular m² de un muro: largo × alto. Una pieza de 3 × 3 m tiene unos 30 m² de muros.</p>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold">¿Dónde es el trabajo?</h2>
          <input className={input} placeholder="Dirección (calle y número)" value={f.address} onChange={(e) => set("address", e.target.value)} autoComplete="street-address" />
          <div className="grid grid-cols-2 gap-3">
            <select className={input} value={f.comuna} onChange={(e) => set("comuna", e.target.value)}>
              <option value="">Comuna</option>
              {COMUNAS.map((c) => (
                <option key={c}>{c}</option>
              ))}
              <option>Otra</option>
            </select>
            <label className="flex items-center gap-2">
              <span className="text-sm font-bold">Piso</span>
              <input type="number" min={1} max={40} className={input} value={f.floor} onChange={(e) => set("floor", Math.max(1, Math.min(40, Number(e.target.value) || 1)))} />
            </label>
          </div>
          {settings.materials_pct > 0 && materialsAllowed && (
            <label className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <input type="checkbox" className="mt-1" checked={f.materials} onChange={(e) => set("materials", e.target.checked)} />
              <span>
                <span className="flex items-center gap-1.5 font-bold"><Icon name="paintRoller" className="h-4 w-4" strokeWidth={2.2} />Ustedes ponen la pintura y materiales</span>
                <span className="text-sm text-muted">Compramos y llevamos todo lo necesario (+{settings.materials_pct}%).</span>
              </span>
            </label>
          )}
          <textarea
            className={input}
            rows={3}
            placeholder="Cuéntanos más: colores, estado de los muebles, tamaño del TV, horarios del edificio…"
            value={f.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </section>
      )}

      {step === 3 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold">¿Cuándo empezamos?</h2>
          {days.length === 0 ? (
            <p className="text-muted">No hay horas disponibles por ahora. Escríbenos por WhatsApp.</p>
          ) : (
            <>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
                {days.map(([day, ss]) => {
                  const free = ss.some((s) => s.remaining > 0);
                  const [, m, d] = day.split("-");
                  const wd = formatDay(day).split(" ")[0];
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={!free}
                      onClick={() => setF((x) => ({ ...x, day, slot_time: "" }))}
                      className={`flex w-16 shrink-0 flex-col items-center rounded-2xl border-2 py-2 disabled:opacity-30 ${
                        f.day === day ? "border-brand bg-brand text-white" : "border-border bg-card"
                      }`}
                    >
                      <span className="text-xs font-bold capitalize">{wd.slice(0, 3)}</span>
                      <span className="text-xl font-black">{Number(d)}</span>
                      <span className="text-[10px]">{new Date(2000, Number(m) - 1).toLocaleDateString("es-CL", { month: "short" })}</span>
                    </button>
                  );
                })}
              </div>
              {f.day && (
                <div className="space-y-2">
                  <p className="font-bold first-letter:uppercase">{formatDay(f.day)}</p>
                  <div className="flex flex-wrap gap-2">
                    {daySlots.map((s) => (
                      <button
                        key={s.slot_time}
                        type="button"
                        disabled={s.remaining <= 0}
                        onClick={() => set("slot_time", s.slot_time)}
                        className={`rounded-full border-2 px-5 py-2 font-bold disabled:line-through disabled:opacity-40 ${
                          f.slot_time === s.slot_time ? "border-brand bg-brand text-white" : "border-border bg-card"
                        }`}
                      >
                        {s.slot_time} hrs
                      </button>
                    ))}
                  </div>
                  {isSaturday(f.day) && settings.weekend_surcharge_pct > 0 && (
                    <p className="text-xs text-muted">Los sábados tienen un recargo de {settings.weekend_surcharge_pct}%.</p>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {step === 4 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold">Tus datos</h2>
          <input className={input} placeholder="Nombre" value={f.contact_name} onChange={(e) => set("contact_name", e.target.value)} autoComplete="name" />
          <input className={input} type="email" placeholder="Correo (opcional)" value={f.contact_email} onChange={(e) => set("contact_email", e.target.value)} autoComplete="email" />
          <input className={input} type="tel" placeholder="WhatsApp (+56 9 …)" value={f.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} autoComplete="tel" />

          <div className="rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="flex items-center gap-2 font-extrabold">
              <Icon name={cats.length > 1 ? "tools" : iconOf(categories.find((c) => c.slug === cats[0])?.icon ?? "tools")} className="h-5 w-5" />
              {categoriesLabel(available.filter((c) => cats.includes(c.slug)).map((c) => c.slug), categories)}
            </p>
            <p className="text-muted first-letter:uppercase">
              {formatDay(f.day)} · {f.slot_time} hrs
            </p>
            <p className="text-muted">{f.address}, {f.comuna}</p>
            <ul className="mt-3 space-y-1 border-t border-border pt-3">
              {quote.lines.map((l) => (
                <li key={l.label} className="flex justify-between gap-3">
                  <span>{l.label}</span>
                  <span>{formatCLP(l.amount)}</span>
                </li>
              ))}
              <li className="flex justify-between border-t border-border pt-2 text-base font-black">
                <span>Total estimado</span>
                <span>{formatCLP(quote.total)}</span>
              </li>
            </ul>
          </div>
          {state.error && <p className="rounded-xl bg-pass/10 p-3 text-sm font-bold text-pass">{state.error}</p>}
          <button disabled={pending} className="w-full rounded-full bg-brand py-4 text-lg font-extrabold text-white disabled:opacity-60">
            {pending ? "Reservando…" : f.wants_moving && !linked ? "Reservar y seguir con la mudanza" : "Reservar mi hora"}
          </button>
          <p className="text-center text-xs text-muted">No pagas nada ahora. Te contactamos para confirmar.</p>
        </section>
      )}

      <div
        className="fixed inset-x-0 bottom-[60px] z-20 border-t border-border bg-card/95 backdrop-blur md:bottom-0"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-xs font-bold text-muted">Estimado</p>
            <p className="text-xl font-black">{formatCLP(quote.total)}</p>
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="rounded-full border-2 border-border px-4 py-2.5 font-extrabold">
                Atrás
              </button>
            )}
            {step < STEPS.length - 1 && (
              <button
                type="button"
                disabled={!canNext}
                onClick={() => setStep(step + 1)}
                className="rounded-full bg-brand px-6 py-2.5 font-extrabold text-white disabled:opacity-40"
              >
                Siguiente
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
