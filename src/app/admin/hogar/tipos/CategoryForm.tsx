"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/Icon";
import { CATEGORY_ICON_CHOICES, type CategoryRow } from "@/lib/restoration";
import { saveCategory, type CategoryState } from "./actions";

const input = "w-full rounded-xl border border-border bg-background px-3 py-2 font-normal";

/** Crear o editar un tipo de servicio (Pintura, Restauración, Instalaciones…). */
export function CategoryForm({ category, onDone }: { category?: CategoryRow; onDone?: () => void }) {
  const [state, action, pending] = useActionState<CategoryState, FormData>(async (prev, fd) => {
    const res = await saveCategory(prev, fd);
    if (res.ok) onDone?.();
    return res;
  }, {});
  const [icon, setIcon] = useState(category?.icon ?? "tools");

  return (
    <form action={action} className="space-y-4">
      {category && <input type="hidden" name="slug" value={category.slug} />}
      <input type="hidden" name="icon" value={icon} />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block space-y-1 text-sm font-bold">
          Nombre
          <input name="name" required maxLength={40} defaultValue={category?.name} placeholder="Instalaciones y armado" className={input} />
        </label>
        <label className="block space-y-1 text-sm font-bold">
          Descripción corta
          <input name="hint" maxLength={120} defaultValue={category?.hint} placeholder="Televisores, muebles, soportes…" className={input} />
        </label>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-bold">Ícono</p>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_ICON_CHOICES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setIcon(c.key)}
              aria-pressed={icon === c.key}
              title={c.label}
              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 ${icon === c.key ? "border-foreground bg-foreground text-background" : "border-border bg-background"}`}
            >
              <Icon name={c.key} className="h-5 w-5" />
              <span className="sr-only">{c.label}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" name="active" defaultChecked={category?.active ?? true} className="h-4 w-4 accent-[var(--brand)]" />
        Visible en la página y el cotizador
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-full bg-brand px-6 py-3 font-extrabold text-white disabled:opacity-60">
          {pending ? "Guardando…" : category ? "Guardar cambios" : "Crear tipo"}
        </button>
        {state.error && <p className="text-sm font-bold text-pass">{state.error}</p>}
        {state.ok && <p className="text-sm font-bold text-accent">{state.ok}</p>}
      </div>
    </form>
  );
}
