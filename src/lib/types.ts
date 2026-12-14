export type Category = {
  slug: string;
  name: string;
  emoji: string;
  sort_order: number;
};

export type Condition = "nuevo" | "como_nuevo" | "buen_estado" | "con_detalles";
export type ProductStatus = "available" | "reserved" | "sold" | "hidden";

export type Product = {
  id: string;
  title: string;
  description: string;
  category_slug: string;
  price: number;
  original_price: number | null;
  condition: Condition;
  comuna: string | null;
  images: string[];
  quantity: number;
  /** Vendedor dueño del producto (null = MUVEO). Nunca se muestra al público. */
  seller_id?: string | null;
  /** Unidades comprables ahora (stock menos pagos en curso). Solo si se pide en el select. */
  available_units?: number;
  status: ProductStatus;
  /** Tamaño para el despacho (migración de rutas). Vacío = se estima por categoría. */
  size?: "chico" | "mediano" | "grande" | "muy_grande" | null;
  weight_kg?: number | null;
  volume_m3?: number | null;
  /** Frágil: recargo de despacho por unidad */
  fragile?: boolean | null;
  /** Lujo u obra de arte: recargo de manejo + % del valor */
  high_value?: boolean | null;
  /** Accesorios que necesita el vehículo (porta bicicleta, parrilla…) */
  needs_accessories?: string[] | null;
  flash_price: number | null;
  flash_until: string | null;
  reserved_by: string | null;
  reserved_until: string | null;
  sold_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  id: string;
  display_name: string | null;
  comuna: string | null;
  budget_max: number | null;
  /** Situación de mudanza: primer_depa, oficina, ninos… (migración del recomendador) */
  context?: string[];
  onboarded: boolean;
  is_admin: boolean;
};

export type UserCategory = {
  category_slug: string;
  weight: number;
  selected: boolean;
};

export type SwipeAction = "like" | "pass" | "superlike";

export type OrderStatus = "pending" | "paid" | "failed" | "cancelled" | "refunded";

export type Order = {
  id: string;
  user_id: string | null;
  product_id: string;
  amount: number;
  quantity: number;
  reserved_until: string | null;
  status: OrderStatus;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  delivery: "retiro" | "despacho";
  address: string | null;
  comuna?: string | null;
  shipping_amount?: number | null;
  delivery_date?: string | null;
  delivery_slot?: "manana" | "tarde" | "cualquiera";
  address_notes?: string | null;
  mp_preference_id: string | null;
  mp_payment_id: string | null;
  seller_id?: string | null;
  commission_amount?: number | null;
  delivered_at?: string | null;
  release_at?: string | null;
  confirmed_at?: string | null;
  issue_at?: string | null;
  issue_text?: string | null;
  released_at?: string | null;
  refunded_at?: string | null;
  payout_at?: string | null;
  /** Compra del carrito a la que pertenece (varios productos, un pago) */
  checkout_id?: string | null;
  created_at: string;
  paid_at: string | null;
};

export type Checkout = {
  id: string;
  user_id: string | null;
  status: OrderStatus;
  amount: number;
  shipping_amount: number;
  items_count: number;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  delivery: "retiro" | "despacho";
  address: string | null;
  comuna: string | null;
  reserved_until: string | null;
  mp_preference_id: string | null;
  mp_payment_id: string | null;
  created_at: string;
  paid_at: string | null;
  /** Descontado con créditos (falta si no se corrió la migración de créditos) */
  credit_amount?: number;
  /** Créditos usados (unidades) */
  credits_used?: number;
};

export type SellerStatus = "pending" | "approved" | "rejected" | "suspended";

export type Seller = {
  id: string;
  owner_id: string;
  name: string;
  kind: "empresa" | "persona";
  rut: string | null;
  contact_name: string | null;
  email: string;
  phone: string;
  comunas: string[];
  description: string;
  logo_url: string | null;
  status: SellerStatus;
  commission_pct: number | null;
  admin_note: string | null;
  approved_at: string | null;
  bank_name: string | null;
  bank_account_type: "corriente" | "vista" | "ahorro" | "rut" | null;
  bank_account_number: string | null;
  bank_holder_name: string | null;
  bank_holder_rut: string | null;
  created_at: string;
  updated_at: string;
};

export type MarketplaceSettings = {
  id: 1;
  commission_pct: number;
  review_days: number;
  /** Apagado: solo vende MUVEO. */
  marketplace_enabled?: boolean;
  updated_at: string;
};

export type BannerStyle = "aurora" | "laguna" | "pastel" | "plano" | "suave" | "marca" | "oscuro";

/** Páginas donde puede ir un banner */
export type BannerPage = "portada" | "mudanzas" | "conocenos" | "restauracion" | "hogar_conocenos";
/** Páginas con galería de fotos (tabla moving_works) */
export type PhotoPage = "mudanzas" | "conocenos" | "restauracion" | "hogar_conocenos" | "hogar_equipo";
/** Páginas que maneja la sección Hogar (restauracion) del admin */
export const isHogarPage = (p: string) => p === "restauracion" || p.startsWith("hogar_");

/** Lugar del banner dentro de las páginas Mudanzas y Conócenos */
export type BannerPlacement = "arriba" | "abajo";

export type BannerImageLayout = "media" | "completa";

export type HomeBanner = {
  id: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  /** Sin texto de botón, el banner no lleva botón */
  cta_label: string | null;
  href: string | null;
  image_url: string | null;
  /** Con foto: "media" (foto a un lado) o "completa" (foto de fondo con el texto encima) */
  image_layout?: BannerImageLayout;
  style: BannerStyle;
  /** Color del estilo "plano" (#rrggbb) */
  bg_color?: string | null;
  page?: BannerPage;
  placement?: BannerPlacement;
  sort_order: number;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type MovingContext = {
  slug: string;
  label: string;
  reason: string;
  sort_order: number;
};

/** Lo que el recomendador aprendió de un comprador (tabla user_taste) */
export type UserTaste = {
  traits: Record<string, { a: number; s: number; n: number }>;
  price_mu: number | null;
  price_sigma: number | null;
  n_pos: number;
  n_neg: number;
  n_events: number;
  last_event_at: string | null;
};

export type ShippingRate = {
  comuna: string;
  price: number;
  active: boolean;
  updated_at: string;
};
