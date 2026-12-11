import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/brand";
import { hasSupabaseEnv } from "@/lib/env";
import { getPageBanners, getPagePhotos, getRestorationData } from "@/lib/data";
import { formatCLP } from "@/lib/format";
import { iconOf, UNITS } from "@/lib/restoration";
import { SetupNotice } from "@/components/SetupNotice";
import { Icon, type IconName } from "@/components/Icon";
import { PageBanners } from "@/components/PageBanners";
import { PhotoGallery } from "@/components/PhotoGallery";

export const metadata: Metadata = {
  title: "Restauración y pintura",
  description: "Pintamos tu casa y restauramos tus muebles. Cotiza en línea, elige tu hora y nosotros hacemos el resto.",
};

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "calculator", title: "Cotiza en línea", text: "Elige pintura, restauración o ambas y ves el precio al instante." },
  { icon: "calendar", title: "Reserva tu hora", text: "Escoge el día y bloque en que empezamos el trabajo." },
  { icon: "phone", title: "Te confirmamos", text: "Te escribimos por WhatsApp para ver fotos, colores y detalles." },
  { icon: "brush", title: "Manos a la obra", text: "Llegamos con herramientas y protegemos todo antes de empezar." },
];

const FAQ = [
  { q: "¿El precio es final?", a: "Es una estimación según lo que nos cuentas. Si al ver el trabajo encontramos algo distinto (muros dañados, madera con termitas), te avisamos antes de empezar." },
  { q: "¿Quién pone la pintura y los materiales?", a: "Tú eliges: puedes comprarlos tú o pedirnos que los llevemos nosotros. Si los ponemos nosotros, se suma al precio y lo ves en el cotizador." },
  { q: "¿Restauran en mi casa o se llevan los muebles?", a: "Depende del trabajo. Lo pequeño lo hacemos en tu casa; si hace falta taller, retiramos y devolvemos el mueble." },
  { q: "¿Puedo pedir pintura y restauración juntas?", a: "Sí. Marca las dos en el cotizador y lo hacemos en la misma visita." },
];

export default async function RestauracionPage() {
  if (!hasSupabaseEnv()) return <SetupNotice />;
  // Banners y fotos se editan en /admin/paginas?pagina=restauracion
  const [{ services, settings, categories }, banners, photos] = await Promise.all([
    getRestorationData(),
    getPageBanners("restauracion"),
    getPagePhotos("restauracion"),
  ]);

  return (
    <div className="space-y-14">
      <section className="relative overflow-hidden rounded-card bg-foreground px-6 py-10 text-background md:px-12 md:py-16">
        <div className="max-w-xl space-y-4">
          <p className="text-sm font-bold uppercase tracking-widest opacity-70">Restauración {brand.name}</p>
          <h1 className="text-4xl font-black leading-tight md:text-5xl">Muros como nuevos y muebles con otra vida.</h1>
          <p className="text-lg opacity-85">Pintura, restauración o las dos. Cotiza en un minuto y elige cuándo empezamos.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/restauracion/cotizar" className="inline-block rounded-full bg-brand px-6 py-3 font-extrabold text-white transition hover:bg-brand-dark">
              Cotizar y reservar
            </Link>
          </div>
        </div>
        <div className="pointer-events-none absolute -bottom-6 right-6 hidden opacity-90 md:block" aria-hidden>
          <Icon name="paintRoller" className="h-56 w-56" strokeWidth={0.9} />
        </div>
      </section>

      <PageBanners banners={banners} placement="arriba" />

      <section className={`grid gap-4 ${categories.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={`/restauracion/cotizar?tipo=${c.slug}`}
            className="group flex items-center gap-4 rounded-card bg-surface p-5 md:p-8"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-background">
              <Icon name={iconOf(c.icon)} className="h-7 w-7" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-black">{c.name}</span>
              <span className="block text-sm text-muted">{c.hint}</span>
            </span>
            <Icon name="arrow" className="h-6 w-6 transition group-hover:translate-x-1" />
          </Link>
        ))}
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-black">Cómo trabajamos</h2>
        <ol className="grid gap-4 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-card bg-surface p-5">
              <div className="flex items-center justify-between">
                <Icon name={s.icon} className="h-7 w-7" strokeWidth={1.6} />
                <span className="text-sm font-black text-muted">Paso {i + 1}</span>
              </div>
              <h3 className="mt-2 font-extrabold">{s.title}</h3>
              <p className="text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {categories.map((c) => {
        const list = services.filter((s) => s.category === c.slug);
        if (list.length === 0) return null;
        return (
          <section key={c.slug} className="space-y-5">
            <h2 className="flex items-center gap-2 text-2xl font-black">
              <Icon name={iconOf(c.icon)} className="h-6 w-6" strokeWidth={1.8} />
              {c.name}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((s) => (
                <div key={s.slug} className="flex flex-col rounded-card border border-border bg-card p-5">
                  <h3 className="text-lg font-extrabold">{s.name}</h3>
                  <p className="text-sm text-muted">{s.description}</p>
                  <p className="mt-3 text-sm text-muted">Desde</p>
                  <p className="text-2xl font-black">
                    {formatCLP(s.unit_price)} <span className="text-sm font-bold text-muted">{UNITS[s.unit].label}</span>
                  </p>
                  <ul className="mt-3 flex-1 space-y-1 text-sm">
                    {s.includes.map((inc) => (
                      <li key={inc} className="flex gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 text-accent" strokeWidth={2.4} />{inc}</li>
                    ))}
                    <li className="flex gap-2 text-muted">
                      <Icon name="clock" className="mt-0.5 h-4 w-4" strokeWidth={2} />{Number(s.est_days) < 1 ? "Menos de un día" : `~${Number(s.est_days).toLocaleString("es-CL")} ${Number(s.est_days) === 1 ? "día" : "días"}`}
                    </li>
                  </ul>
                  <Link href={`/restauracion/cotizar?trabajo=${s.slug}`} className="mt-4 rounded-full border-2 border-foreground py-2 text-center font-extrabold hover:bg-foreground hover:text-background">
                    Cotizar este
                  </Link>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {settings && (
        <div className="rounded-card bg-surface p-5 text-sm">
          <h3 className="mb-2 font-extrabold">Bueno saber</h3>
          <ul className="grid gap-2 sm:grid-cols-2 [&>li]:flex [&>li]:gap-2">
            {settings.materials_pct > 0 && (
              <li><Icon name="paintRoller" className="mt-0.5 h-4 w-4" />Si ponemos la pintura y materiales: +{settings.materials_pct}% del trabajo</li>
            )}
            {settings.min_price > 0 && <li><Icon name="calculator" className="mt-0.5 h-4 w-4" />Trabajo mínimo: {formatCLP(settings.min_price)}</li>}
            {settings.weekend_surcharge_pct > 0 && <li><Icon name="calendar" className="mt-0.5 h-4 w-4" />Sábados: +{settings.weekend_surcharge_pct}%</li>}
            <li><Icon name="shield" className="mt-0.5 h-4 w-4" />Protegemos pisos y muebles antes de empezar</li>
          </ul>
        </div>
      )}

      <PhotoGallery photos={photos} eyebrow="Antes y después" title="Trabajos realizados" />

      <section className="space-y-4">
        <h2 className="text-2xl font-black">Preguntas frecuentes</h2>
        <div className="space-y-2">
          {FAQ.map((f) => (
            <details key={f.q} className="border-b border-border py-4">
              <summary className="cursor-pointer font-extrabold">{f.q}</summary>
              <p className="mt-2 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <PageBanners banners={banners} placement="abajo" />

      <Link href="/restauracion/cotizar?mudanza=si" className="group flex items-center gap-4 rounded-card bg-brand-soft p-5 md:p-8">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-background">
          <Icon name="truck" className="h-7 w-7" />
        </span>
        <span className="flex-1">
          <span className="block text-lg font-black">¿Te cambias de casa?</span>
          <span className="block text-sm text-muted">Pide restauración y mudanza juntas: pintamos o restauramos y también te llevamos.</span>
        </span>
        <Icon name="arrow" className="h-6 w-6 transition group-hover:translate-x-1" />
      </Link>
    </div>
  );
}
