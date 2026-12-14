/**
 * CONTENIDO DE LA PÁGINA "CONÓCENOS" DE SERVICIOS PARA EL HOGAR (/hogar/conocenos)
 * Textos fijos: cámbialos aquí. Las fotos de trabajos, del equipo y los banners
 * se editan en Admin → Banners y fotos ("Conócenos hogar" y "Equipo hogar").
 * Los servicios ("Lo que hacemos") salen de Admin → Hogar → Tipos de servicio.
 */
import type { IconName } from "@/components/Icon";

/** Compromisos */
export const PROMISES: { icon: IconName; title: string; text: string }[] = [
  { icon: "calculator", title: "Precio claro antes de empezar", text: "Cotizas en línea y confirmamos el valor contigo, con fotos, antes de mover un dedo. Sin sorpresas al final." },
  { icon: "shield", title: "Cuidamos tu casa", text: "Protegemos pisos y muebles, y dejamos todo limpio y ordenado al terminar." },
  { icon: "tools", title: "Herramientas propias", text: "Llegamos con taladro, escaleras, anclajes y lo necesario para hacer el trabajo bien." },
  { icon: "chat", title: "Atención directa", text: "Coordinas por WhatsApp con quien hace el trabajo, de principio a fin." },
];

/** Cómo trabajamos */
export const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "calculator", title: "Cotizas", text: "Eliges pintura, restauración, instalaciones o varios a la vez." },
  { icon: "camera", title: "Nos mandas fotos", text: "Con fotos afinamos el precio y llevamos los materiales correctos." },
  { icon: "calendar", title: "Agendamos", text: "Llegamos el día y bloque que elegiste." },
  { icon: "ok", title: "Entregamos", text: "Revisas el trabajo terminado con nosotros antes de irnos." },
];
