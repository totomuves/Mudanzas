/**
 * CONTENIDO DE LA PÁGINA "CONÓCENOS" DE SERVICIOS PARA EL HOGAR (/hogar/conocenos)
 * Misma estructura que /mudanzas/conocenos. Cambia los textos aquí: se actualizan al publicar.
 * Los tipos de servicio, precios y tiempos salen de /admin/hogar (no van aquí).
 * Las fotos y banners son los de la página Hogar en /admin/paginas?pagina=restauracion.
 */
import type { IconName } from "@/components/Icon";

/** Compromisos */
export const PROMISES_HOGAR: { icon: IconName; title: string; text: string }[] = [
  { icon: "calculator", title: "Precio claro antes", text: "Cotizas en línea y ves el valor al instante. Si al llegar vemos algo distinto, te avisamos antes de empezar." },
  { icon: "calendar", title: "Tú eliges la hora", text: "Reservas el día y el bloque en que empezamos. Llegamos a esa hora." },
  { icon: "chat", title: "Atención directa", text: "Coordinas colores, fotos y detalles por WhatsApp con quien hace el trabajo." },
  { icon: "shield", title: "Tu casa protegida", text: "Cubrimos pisos y muebles antes de empezar y dejamos todo limpio al terminar." },
];

/** Lo que llevamos (reemplaza la sección del vehículo) */
export const KIT_HOGAR = {
  title: "Llegamos con todo",
  intro: "No necesitas tener nada en casa: llevamos las herramientas y la protección. Los materiales los pones tú o los llevamos nosotros.",
  specs: [
    { icon: "drill", label: "Herramientas", value: "Taladro, anclajes, lijadora y rodillos" },
    { icon: "shield", label: "Protección", value: "Nylon, cinta y cubre pisos" },
    { icon: "paintRoller", label: "Materiales", value: "Los pones tú o los llevamos" },
    { icon: "armchair", label: "Taller", value: "Si hace falta, retiramos y devolvemos" },
  ] as { icon: IconName; label: string; value: string }[],
};

/** Quién está detrás */
export const FOUNDER_HOGAR = {
  name: "Cristóbal Middleton",
  role: "Fundador",
  text: "Cada trabajo se coordina directamente con él: precio claro, hora reservada, casa protegida y comunicación directa por WhatsApp.",
};
