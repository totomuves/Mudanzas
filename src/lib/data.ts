import "server-only";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_CATEGORIES, type CategoryRow, type RestorationService, type RestorationSettings } from "./restoration";
import type { BannerPage, Category, HomeBanner, Product, ShippingRate } from "./types";
import type { MovingSettings, ServiceType } from "./moving";
import { COMUNAS } from "./comunas";
import { readPricing, type PricingMode } from "./shipping-pricing";

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*").order("sort_order");
  return (data ?? []) as Category[];
}

export function categoryMap(categories: Category[]) {
  return Object.fromEntries(categories.map((c) => [c.slug, c])) as Record<string, Category>;
}

export async function getProduct(id: string): Promise<Product | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*, available_units")
    .eq("id", id)
    .maybeSingle();
  return (data as Product | null) ?? null;
}

/** Banners activos de una página (vacío si aún no se corre la migración de banners). */
export async function getPageBanners(page: BannerPage): Promise<HomeBanner[]> {
  const supabase = await createClient();
  const query = () =>
    supabase.from("home_banners").select("*").eq("active", true).order("sort_order").order("created_at");
  const { data, error } = await query().eq("page", page);
  if (error) {
    // Sin la migración 20261116140000 no existe la columna "page": todos los banners son de la portada
    if (page === "portada" && (error.code === "42703" || error.code === "PGRST204")) {
      const old = await query();
      return (old.data ?? []) as HomeBanner[];
    }
    return [];
  }
  return (data ?? []) as HomeBanner[];
}

/** Banners activos de la portada. */
export function getHomeBanners(): Promise<HomeBanner[]> {
  return getPageBanners("portada");
}

/** Comunas con despacho activo y su precio (vacío si aún no se corre la migración). */
export async function getShippingRates(): Promise<Pick<ShippingRate, "comuna" | "price">[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shipping_rates")
    .select("comuna, price")
    .eq("active", true)
    .order("comuna");
  if (error) return [];
  return ((data ?? []) as Pick<ShippingRate, "comuna" | "price">[]).sort((a, b) => a.comuna.localeCompare(b.comuna, "es"));
}

/**
 * Cómo se cobra el despacho en el checkout.
 * fijo: lista de comunas con su precio. automatico: todas las comunas; el precio
 * se calcula con la dirección (desde minPrice).
 */
export type ShippingConfig = {
  mode: PricingMode;
  rates: { comuna: string; price: number | null }[];
  minPrice: number;
};

export async function getShippingConfig(): Promise<ShippingConfig> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("delivery_settings")
    .select("pricing_mode, margin_pct, min_price, max_km, round_to, trip_share_pct")
    .eq("id", 1)
    .maybeSingle();
  const pricing = readPricing(data);
  if (pricing.pricing_mode === "automatico") {
    return { mode: "automatico", rates: COMUNAS.map((comuna) => ({ comuna, price: null })), minPrice: pricing.min_price };
  }
  const rates = await getShippingRates();
  return { mode: "fijo", rates, minPrice: rates.length ? Math.min(...rates.map((r) => r.price)) : 0 };
}

export async function getMovingData() {
  const supabase = await createClient();
  const [{ data: services }, { data: settings }] = await Promise.all([
    supabase.from("service_types").select("*").eq("active", true).order("sort_order"),
    supabase.from("moving_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  return {
    services: (services ?? []) as ServiceType[],
    settings: settings as MovingSettings | null,
  };
}

/** Trabajos y ajustes del servicio de restauración (vacío si aún no se corre la migración). */
export async function getRestorationData() {
  const supabase = await createClient();
  const [{ data: services }, { data: settings }, { data: moving }, cats] = await Promise.all([
    supabase.from("restoration_services").select("*").eq("active", true).order("sort_order"),
    supabase.from("restoration_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("moving_settings").select("whatsapp").eq("id", 1).maybeSingle(),
    supabase.from("restoration_categories").select("*").eq("active", true).order("sort_order"),
  ]);
  const s = settings as RestorationSettings | null;
  // Sin la migración de tipos se usan pintura y restauración
  const categories = cats.error ? DEFAULT_CATEGORIES : ((cats.data ?? []) as CategoryRow[]);
  return {
    categories,
    // Solo trabajos de tipos visibles
    services: ((services ?? []) as RestorationService[]).filter((x) => categories.some((c) => c.slug === x.category)),
    // Sin WhatsApp propio se usa el de mudanzas
    settings: s ? { ...s, whatsapp: s.whatsapp || (moving?.whatsapp as string | null) || null } : null,
  };
}

/** Todos los tipos de servicio del hogar, también los ocultos (para el admin). */
export async function getAllRestorationCategories(): Promise<{ categories: CategoryRow[]; missing: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("restoration_categories").select("*").order("sort_order").order("slug");
  return error ? { categories: DEFAULT_CATEGORIES, missing: true } : { categories: (data ?? []) as CategoryRow[], missing: false };
}

/** Fotos visibles de la galería de una página (vacío si aún no se corre la migración). */
export async function getPagePhotos(page: "mudanzas" | "conocenos" | "restauracion") {
  const supabase = await createClient();
  const query = () =>
    supabase.from("moving_works").select("id, image_url, title, caption").eq("active", true).order("sort_order").order("created_at");
  let res = await query().eq("page", page);
  // Sin la migración de páginas no existe la columna: todas las fotos son de Conócenos
  if (res.error && page === "conocenos") res = await query();
  if (res.error) return [];
  return (res.data ?? []) as { id: string; image_url: string; title: string | null; caption: string | null }[];
}
