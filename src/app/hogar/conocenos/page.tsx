import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { brand } from "@/brand";
import { hasSupabaseEnv } from "@/lib/env";
import { Icon } from "@/components/Icon";
import { PageBanners } from "@/components/PageBanners";
import { PhotoGallery, type GalleryPhoto } from "@/components/PhotoGallery";
import { getPageBanners, getPagePhotos, getRestorationData } from "@/lib/data";
import type { HomeBanner } from "@/lib/types";
import { iconOf, type CategoryRow } from "@/lib/restoration";
import { PROMISES, STEPS } from "@/lib/conocenos-hogar";
import { getReviews } from "@/lib/google-reviews";
import { GoogleReviews, Stars } from "@/components/GoogleReviews";

export const metadata: Metadata = {
  title: "Conócenos · Servicios para el hogar",
  description: "Pintura, restauración de muebles e instalaciones en tu casa, con precio claro antes de empezar y atención directa por WhatsApp.",
};

// Se rehace cada 10 minutos (por las fotos y banners que se editan en /admin/paginas)
export const revalidate = 600;

async function getPageData() {
  if (!hasSupabaseEnv()) {
    return { works: [] as GalleryPhoto[], team: [] as GalleryPhoto[], banners: [] as HomeBanner[], categories: [] as CategoryRow[], whatsapp: null as string | null };
  }
  // Si todavía no se corren las migraciones, esas secciones simplemente no se muestran
  const [works, team, banners, home] = await Promise.all([
    getPagePhotos("hogar_conocenos"),
    getPagePhotos("hogar_equipo"),
    getPageBanners("hogar_conocenos"),
    getRestorationData(),
  ]);
  return {
    works,
    team,
    banners,
    categories: home.categories.filter((c) => home.services.some((s) => s.category === c.slug)),
    whatsapp: home.settings?.whatsapp?.replace(/\D/g, "") || null,
  };
}

export default async function ConocenosHogarPage() {
  const [{ works, team, banners, categories, whatsapp }, reviews] = await Promise.all([getPageData(), getReviews()]);
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola ${brand.name}, quiero cotizar un trabajo para mi casa.`)}`
    : null;
  const cover = works[0];

  return (
    <div className="space-y-16">
      {/* Portada con degradado del logo y la primera foto de trabajos (si hay) */}
      <section className="grid overflow-hidden rounded-card bg-[linear-gradient(120deg,#0b8f86_0%,#3f6fd8_50%,#5b3fe0_100%)] text-white md:grid-cols-[1.05fr_1fr]">
        <div className="flex flex-col justify-center gap-4 p-6 md:p-12">
          <p className="text-xs font-bold uppercase tracking-widest text-white/80">Servicios para el hogar {brand.name}</p>
          <h1 className="text-4xl font-black leading-tight md:text-5xl">Tu casa, en buenas manos.</h1>
          <p className="text-lg text-white/90">
            Pintamos, restauramos tus muebles e instalamos lo que necesites, con precio claro antes de empezar y la casa limpia al terminar.
          </p>
          <a href="#resenas" className="flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-bold backdrop-blur hover:bg-white/25">
            <Stars color="text-white" />
            <span>{reviews.rating} en Google{reviews.count ? ` · ${reviews.count} reseñas` : " · clientes reales"}</span>
          </a>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/hogar/cotizar" className="rounded-full bg-white px-6 py-3 font-extrabold text-[#17151f] transition hover:bg-white/90">
              Cotizar mi trabajo
            </Link>
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-full border-2 border-white/70 px-6 py-3 font-extrabold hover:bg-white/10">
                <Icon name="chat" className="h-5 w-5" strokeWidth={2} />WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="relative min-h-56 md:min-h-full">
          {cover ? (
            <Image src={cover.image_url} alt={cover.title ?? `Trabajo de ${brand.name}`} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
          ) : (
            <div className="flex h-full min-h-56 items-center justify-center gap-6 bg-white/10" aria-hidden>
              <Icon name="paintRoller" className="h-20 w-20 text-white/90" strokeWidth={1.1} />
              <Icon name="armchair" className="h-20 w-20 text-white/90" strokeWidth={1.1} />
              <Icon name="drill" className="h-20 w-20 text-white/90" strokeWidth={1.1} />
            </div>
          )}
        </div>
      </section>

      {/* Banners de arriba (se editan en /admin/paginas?pagina=hogar_conocenos) */}
      <PageBanners banners={banners} placement="arriba" />

      {/* Compromisos */}
      <section className="space-y-5">
        <h2 className="text-2xl font-black">Por qué confiar en nosotros</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((p) => (
            <li key={p.title} className="rounded-card bg-surface p-5">
              <Icon name={p.icon} className="h-7 w-7 text-brand" strokeWidth={1.6} />
              <h3 className="mt-3 font-extrabold">{p.title}</h3>
              <p className="mt-1 text-sm text-muted">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Equipo (fotos en /admin/paginas?pagina=hogar_equipo) */}
      {team.length > 0 && (
        <section id="equipo" className="scroll-mt-24 space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted">El equipo</p>
            <h2 className="text-2xl font-black">Quiénes van a tu casa</h2>
          </div>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {team.map((m) => (
              <li key={m.id} className="overflow-hidden rounded-card border border-border bg-card">
                <div className="relative aspect-square bg-surface">
                  <Image src={m.image_url} alt={m.title ?? "Integrante del equipo"} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover" />
                </div>
                <div className="p-4">
                  <p className="font-extrabold">{m.title}</p>
                  {m.caption && <p className="text-sm text-muted">{m.caption}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Lo que hacemos (tipos de Admin → Hogar → Tipos de servicio) */}
      {categories.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-2xl font-black">Lo que hacemos</h2>
          <ul className={`grid gap-4 sm:grid-cols-2 ${categories.length >= 3 ? "lg:grid-cols-3" : ""}`}>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/hogar/cotizar?tipo=${c.slug}`} className="group flex h-full gap-4 rounded-card border border-border bg-card p-5 hover:border-foreground">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface">
                    <Icon name={iconOf(c.icon)} className="h-6 w-6" strokeWidth={1.6} />
                  </span>
                  <span className="flex-1">
                    <span className="block font-extrabold">{c.name}</span>
                    <span className="block text-sm text-muted">{c.hint}</span>
                  </span>
                  <Icon name="arrow" className="mt-1 h-5 w-5 transition group-hover:translate-x-1" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Trabajos realizados (fotos en /admin/paginas?pagina=hogar_conocenos) */}
      <PhotoGallery photos={works} eyebrow="Trabajos realizados" title="Antes y después" />

      {/* Cómo trabajamos */}
      <section className="rounded-card bg-brand-soft p-6 md:p-8">
        <h2 className="text-lg font-black">Cómo trabajamos</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-card bg-card p-4">
              <div className="flex items-center justify-between">
                <Icon name={s.icon} className="h-6 w-6" strokeWidth={1.6} />
                <span className="text-sm font-black text-muted">Paso {i + 1}</span>
              </div>
              <p className="mt-2 font-extrabold">{s.title}</p>
              <p className="text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Reseñas de Google de MUVEO (mismo componente que en mudanzas) */}
      <GoogleReviews id="resenas" data={reviews} title="Lo que dicen nuestros clientes" />

      {/* Banners de abajo */}
      <PageBanners banners={banners} placement="abajo" />

      {/* Cierre */}
      <section className="rounded-card bg-[linear-gradient(120deg,#5b3fe0_0%,#8f5ce0_45%,#e0609a_100%)] p-6 text-center text-white md:p-12">
        <h2 className="text-3xl font-black">¿Dejamos lista tu casa?</h2>
        <p className="mx-auto mt-2 max-w-xl text-white/90">Cuéntanos qué necesitas y mándanos fotos. Confirmamos el valor contigo antes de empezar.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/hogar/cotizar" className="rounded-full bg-white px-6 py-3 font-extrabold text-[#17151f] hover:bg-white/90">
            Cotizar mi trabajo
          </Link>
          {waHref && (
            <a href={waHref} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-full border-2 border-white/70 px-6 py-3 font-extrabold hover:bg-white/10">
              <Icon name="chat" className="h-5 w-5" strokeWidth={2} />Escribir por WhatsApp
            </a>
          )}
        </div>
      </section>
    </div>
  );
}
