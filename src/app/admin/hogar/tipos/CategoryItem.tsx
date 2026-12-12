"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { iconOf, type CategoryRow } from "@/lib/restoration";
import { CategoryForm } from "./CategoryForm";
import { moveCategory } from "./actions";

export function CategoryItem({ category, count, first, last }: { category: CategoryRow; count: number; first: boolean; last: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <li className={`space-y-4 rounded-2xl border border-border bg-card p-4 ${category.active ? "" : "opacity-70"}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface">
          <Icon name={iconOf(category.icon)} className="h-6 w-6" strokeWidth={1.6} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">{category.name}</p>
          <p className="text-sm text-muted">{category.hint || "Sin descripción"} · {count} {count === 1 ? "trabajo" : "trabajos"}</p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${category.active ? "bg-accent/12 text-accent" : "bg-surface text-muted"}`}>
          {category.active ? "Visible" : "Oculto"}
        </span>
        <div className="flex items-center gap-1 text-sm font-bold">
          <form action={moveCategory}>
            <input type="hidden" name="slug" value={category.slug} />
            <input type="hidden" name="dir" value="up" />
            <button disabled={first} className="rounded-full px-3 py-1.5 hover:bg-surface disabled:opacity-30" aria-label="Subir"><Icon name="up" className="h-4 w-4" strokeWidth={2.2} /></button>
          </form>
          <form action={moveCategory}>
            <input type="hidden" name="slug" value={category.slug} />
            <input type="hidden" name="dir" value="down" />
            <button disabled={last} className="rounded-full px-3 py-1.5 hover:bg-surface disabled:opacity-30" aria-label="Bajar"><Icon name="down" className="h-4 w-4" strokeWidth={2.2} /></button>
          </form>
          <button onClick={() => setEditing((v) => !v)} className="rounded-full px-3 py-1.5 hover:bg-surface">
            {editing ? "Cerrar" : "Editar"}
          </button>
        </div>
      </div>
      {editing && <CategoryForm category={category} onDone={() => setEditing(false)} />}
    </li>
  );
}
