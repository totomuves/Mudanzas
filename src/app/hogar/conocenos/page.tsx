import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { brand } from "@/brand";
import { hasSupabaseEnv } from "@/lib/env";
import { Icon } from "@/components/Icon";
import { PageBanners } from "@/components/PageBanners";
import { PhotoGallery, type GalleryPhoto } from "@/components/PhotoGallery";
import { getPagePhotos, getPageBanners, getRestorationData } from "@/lib/data";
import type { HomeBanner } from "@/lib/types";
import { formatCLP } from "@/lib/format";
import { iconOf, UNITS } from "@/lib/restoration";
import { FOUNDER_HOGAR, KIT_HOGAR, PROMISES_HOGAR } from "@/lib/conocenos-hogar";
import { getReviews } from "@/lib/google-reviews";
import { GoogleReviews, Stars } from "@/components/GoogleReviews";

export const metadata: Metadata = {
  title: "Conócenos · Servicios para el hogar",
  description:
    "Pintura, restauración de muebles e instalaciones en Santiago, con precio claro antes de empezar, hora reservada y atención directa. 5,0 en Google.",
};

// Se rehace cada 10 minutos (por las fotos, banners y servicios que se editan en el admin)
export const revalidate = 600;

type Data = Awaited<ReturnType<typeof getRestorationData>>;

async function getPageData() {
  if (!hasSupabaseEnv()) {
    return { works: [] as GalleryPhoto[], banners: [] as HomeBanner[], data: { categories: [], services: [], settings: null } as unknown as Data };
  }
  // Mismas fotos y banners que la página Hogar (/admin/paginas?pagina=restauracion)
  const [works, banners, data] = await Promise.all([getPagePhotos("restauracion"), getPageBanners("restauracion"), getRestorationData()]);
  return { works, banners, data };
}

const dias = (d: number) => (d < 1 ? "Menos de un día" : `~${d.toLocaleString("es-CL")} ${d === 1 ? "día" : "días"}`);

export default async function ConocenosHogarPage() {
  const [{ works, banners, data }, reviews] = await Promise.all([getPageData(), getReviews()]);
  const { categories, services, settings } = data;
  const whatsapp = settings?.whatsapp?.replace(/\D/g, "") || null;
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola ${brand.name}, quiero cotizar un servicio para mi casa.`)}`
    : null;
  const portada = works[0]?.image_url;
  // Tiempos de referencia: uno o dos trabajos por tipo, con su precio desde
  const referencia = categories.flatMap((c) => services.filter((s) => s.category === c.slug).slice(0, 2)).slice(0, 8);

  return (
    <div className="space-y-16">
      {/* Portada con degradado del logo y la primera foto de trabajos */}
      <section className="grid overflow-hidden rounded-card bg-[linear-gradient(120deg,#5b3fe0_0%,#8f5ce0_45%,#e0609a_100%)] text-white md:grid-cols-[1.05fr_1fr]">
        <div className="flex flex-col justify-center gap-4 p-6 md:p-12">
          <p className="text-xs font-bold uppercase tracking-widest text-white/80">Servicios para el hogar {brand.name}</p>
          <h1 className="text-4xl font-black leading-tight md:text-5xl">Tu casa, en buenas manos.</h1>
          <p className="text-lg text-white/90">
            Pintura, restauración de muebles e instalaciones en Santiago, con precio claro antes de empezar, hora reservada y atención directa.
          </p>
          <a href="#resenas" className="flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-bold backdrop-blur hover:bg-white/25">
            <Stars color="text-white" />
            <span>{reviews.rating} en Google{reviews.count ? ` · ${reviews.count} reseñas` : " · clientes reales"}</span>
          </a>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/hogar/cotizar" className="rounded-full bg-white px-6 py-3 font-extrabold text-[#17151f] transition hover:bg-white/90">
              Cotizar y reservar
            </Link>
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-full border-2 border-white/70 px-6 py-3 font-extrabold hover:bg-white/10">
                <Icon name="chat" className="h-5 w-5" strokeWidth={2} />WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="relative min-h-56 md:min-h-full">
          {portada ? (
            <Image src={portada} alt={works[0]?.title || `Trabajo de ${brand.name}`} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
          ) : (
            <div className="flex h-full min-h-56 items-center justify-center gap-6 bg-white/10" aria-hidden>
              <Icon name="paintRoller" className="h-20 w-20" strokeWidth={1.2} />
              <Icon name="armchair" className="h-20 w-20" strokeWidth={1.2} />
              <Icon name="drill" className="h-20 w-20" strokeWidth={1.2} />
            </div>
          )}
        </div>
      </section>

      {/* Banners de arriba (los de la página Hogar en /admin/paginas) */}
      <PageBanners banners={banners} placement="arriba" />

      {/* Compromisos */}
      <section className="space-y-5">
        <h2 className="text-2xl font-black">Por qué confiar en nosotros</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES_HOGAR.map((p) => (
            <li key={p.title} className="rounded-card bg-surface p-5">
              <Icon name={p.icon} className="h-7 w-7 text-brand" strokeWidth={1.6} />
              <h3 className="mt-3 font-extrabold">{p.title}</h3>
              <p className="mt-1 text-sm text-muted">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Lo que llevamos (en mudanzas aquí va el vehículo) */}
      <section className="grid gap-6 md:grid-cols-2 md:items-center">
        <div className="relative aspect-[2/1] overflow-hidden rounded-card bg-surface">
          {works[1]?.image_url ? (
            <Image src={works[1].image_url} alt={works[1].title || KIT_HOGAR.title} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center gap-6 text-muted" aria-hidden>
              <Icon name="tools" className="h-16 w-16" strokeWidth={1.2} />
              <Icon name="brush" className="h-16 w-16" strokeWidth={1.2} />
              <Icon name="hammer" className="h-16 w-16" strokeWidth={1.2} />
            </div>
          )}
        </div>
        <div className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">El equipo</p>
          <h2 className="text-3xl font-black">{KIT_HOGAR.title}</h2>
          <p className="text-muted">{KIT_HOGAR.intro}</p>
          <dl className="grid grid-cols-2 gap-3">
            {KIT_HOGAR.specs.map((s) => (
              <div key={s.label} className="flex gap-3 rounded-card border border-border p-3">
                <Icon name={s.icon} className="mt-0.5 h-5 w-5 shrink-0 text-brand" strokeWidth={1.8} />
                <div>
                  <dt className="text-xs text-muted">{s.label}</dt>
                  <dd className="text-sm font-extrabold">{s.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ¿Cuánto toma? (en mudanzas: ¿Cuánto cabe?). Sale de los trabajos y tiempos cargados en /admin/hogar */}
      {referencia.length > 0 && (
        <section className="rounded-card bg-brand-soft p-6 md:p-8">
          <div className="flex items-center gap-2">
            <Icon name="clock" className="h-5 w-5" strokeWidth={1.8} />
            <h2 className="text-lg font-black">¿Cuánto toma y cuánto cuesta?</h2>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {referencia.map((s) => (
              <li key={s.slug} className="rounded-card bg-card p-4">
                <p className="font-extrabold">{s.name}</p>
                <p className="text-sm text-muted">{dias(Number(s.est_days))} · desde {formatCLP(s.unit_price)} {UNITS[s.unit].label}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Trabajos realizados (las fotos de la página Hogar) */}
      <PhotoGallery photos={works} eyebrow="Antes y después" title="Así trabajamos" />

      {/* Servicios: los tipos que están activos en /admin/hogar */}
      {categories.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-2xl font-black">Lo que hacemos</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/hogar/cotizar?tipo=${c.slug}`} className="group flex h-full gap-4 rounded-card border border-border bg-card p-5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface">
                    <Icon name={iconOf(c.icon)} className="h-6 w-6" strokeWidth={1.6} />
                  </span>
                  <span className="flex-1">
                    <span className="block font-extrabold">{c.name}</span>
                    <span className="block text-sm text-muted">{c.hint}</span>
                  </span>
                  <Icon name="arrow" className="mt-1 h-5 w-5 transition group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Reseñas (mismo componente que en mudanzas) */}
      <GoogleReviews id="resenas" data={reviews} />

      {/* Quién está detrás */}
      <section className="grid gap-6 rounded-card border border-border p-6 md:grid-cols-[auto_1fr] md:items-center md:p-10">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(135deg,#5b3fe0,#0b8f86)] text-2xl font-black text-white" aria-hidden>
          {FOUNDER_HOGAR.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
        </span>
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Quién está detrás</p>
          <h2 className="text-2xl font-black">{FOUNDER_HOGAR.name}</h2>
          <p className="text-sm font-bold text-brand">{FOUNDER_HOGAR.role}</p>
          <p className="text-muted">{FOUNDER_HOGAR.text}</p>
        </div>
      </section>

      {/* Modelo MUVEO: lo que sale de la casa tiene segunda vida */}
      <section className="grid gap-6 rounded-card bg-[linear-gradient(120deg,#e4ddff_0%,#fbd9e8_55%,#c9f2ee_100%)] p-6 text-[#17151f] md:grid-cols-[1fr_auto] md:items-center md:p-10">
        <div className="space-y-2">
          <Icon name="recycle" className="h-8 w-8" strokeWidth={1.6} />
          <h2 className="text-2xl font-black">Lo que cambias, tiene segunda vida</h2>
          <p className="max-w-2xl text-[#17151f]/80">
            Si al renovar sobra un mueble, una lámpara o un electro que ya no quieres, cuéntanos. Lo revisamos ese mismo día y lo que aceptamos
            termina en la tienda {brand.name} a precios muy bajos, para que otra casa lo aproveche.
          </p>
        </div>
        <Link href="/descubrir" className="flex w-fit items-center gap-2 rounded-full bg-[#5b3fe0] px-6 py-3 font-extrabold text-white hover:opacity-90">
          Ver la tienda <Icon name="arrow" className="h-4 w-4" strokeWidth={2.2} />
        </Link>
      </section>

      {/* Banners de abajo */}
      <PageBanners banners={banners} placement="abajo" />

      {/* Cierre */}
      <section className="rounded-card bg-[linear-gradient(120deg,#0b8f86_0%,#3f6fd8_55%,#5b3fe0_100%)] p-6 text-center text-white md:p-12">
        <h2 className="text-3xl font-black">¿Listo para renovar tu casa?</h2>
        <p className="mx-auto mt-2 max-w-xl text-white/90">Elige los servicios, mira el precio y reserva tu hora. Te escribimos para afinar colores y detalles.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/hogar/cotizar" className="rounded-full bg-white px-6 py-3 font-extrabold text-[#17151f] hover:bg-white/90">
            Cotizar y reservar
          </Link>
          {waHref && (
            <a href={waHref} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-full border-2 border-white/70 px-6 py-3 font-extrabold hover:bg-white/10">
              <Icon name="chat" className="h-5 w-5" strokeWidth={2} />Escribir por WhatsApp
            </a>
          )}
        </div>
        <Link href="/mudanzas/conocenos" className="mt-4 inline-block text-sm font-bold text-white/85 underline underline-offset-4 hover:text-white">
          ¿También te mudas? Conoce nuestras mudanzas
        </Link>
      </section>
    </div>
  );
}
