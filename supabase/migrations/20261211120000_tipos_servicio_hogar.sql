-- =============================================================
-- TIPOS DE SERVICIO EDITABLES + INSTALACIONES Y ARMADO
-- Antes los tipos eran fijos (pintura y restauración). Ahora están en
-- la tabla restoration_categories y se editan en el admin
-- (Admin → Restauración → Tipos de servicio).
-- Se agrega el tipo "Instalaciones y armado" con sus trabajos de ejemplo.
-- Necesita haber corrido antes 20261211100000_restauracion.sql.
-- Se puede correr más de una vez sin problema.
-- =============================================================

-- 1. Tipos de servicio
create table if not exists public.restoration_categories (
  slug text primary key,
  name text not null check (char_length(trim(name)) between 2 and 40),
  hint text not null default '',
  icon text not null default 'tools',
  sort_order int not null default 0,
  active boolean not null default true
);

insert into public.restoration_categories (slug, name, hint, icon, sort_order) values
  ('pintura', 'Pintura', 'Muros, cielos, fachadas, puertas y ventanas', 'paintRoller', 1),
  ('restauracion', 'Restauración', 'Muebles de madera, sillas, retapizado y pisos', 'armchair', 2),
  ('instalacion', 'Instalaciones y armado', 'Televisores, muebles, soportes, electrodomésticos y cámaras', 'drill', 3)
on conflict (slug) do nothing;

alter table public.restoration_categories enable row level security;
drop policy if exists "tipos hogar visibles" on public.restoration_categories;
create policy "tipos hogar visibles" on public.restoration_categories
  for select using (active or public.can_admin('restauracion'));
drop policy if exists "admin gestiona tipos hogar" on public.restoration_categories;
create policy "admin gestiona tipos hogar" on public.restoration_categories
  for all to authenticated using (public.can_admin('restauracion')) with check (public.can_admin('restauracion'));

-- 2. Los trabajos apuntan a un tipo de la tabla (ya no a una lista fija)
alter table public.restoration_services drop constraint if exists restoration_services_category_check;
alter table public.restoration_services drop constraint if exists restoration_services_category_fkey;
alter table public.restoration_services
  add constraint restoration_services_category_fkey
  foreign key (category) references public.restoration_categories (slug) on update cascade;

-- Nueva forma de cobro: por hora
alter table public.restoration_services drop constraint if exists restoration_services_unit_check;
alter table public.restoration_services
  add constraint restoration_services_unit_check check (unit in ('m2', 'unidad', 'ambiente', 'hora', 'trabajo'));

-- 3. Las solicitudes guardan los tipos pedidos (puede ser uno o varios)
alter table public.restoration_requests add column if not exists categories text[] not null default '{}';
update public.restoration_requests
set categories = array_remove(array[
  case when wants_painting then 'pintura' end,
  case when wants_restoration then 'restauracion' end
], null)
where categories = '{}';
-- Ya no se exige pintura o restauración: puede ser solo instalación
alter table public.restoration_requests drop constraint if exists restoration_requests_check;

create or replace function public.create_restoration_request(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (p->>'day')::date;
  v_slot text := p->>'slot_time';
  v_user uuid := nullif(p->>'user_id', '')::uuid;
  v_booking uuid := nullif(p->>'moving_booking_id', '')::uuid;
  v_free int;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('restauracion' || v_day::text || v_slot));

  select remaining into v_free
  from public.get_restoration_availability(v_day, v_day) a
  where a.slot_time = v_slot;
  if coalesce(v_free, 0) <= 0 then
    return null;
  end if;

  if v_booking is not null and not exists (
    select 1 from public.bookings b where b.id = v_booking and b.user_id = v_user
  ) then
    v_booking := null;
  end if;

  insert into public.restoration_requests (
    user_id, day, slot_time, wants_painting, wants_restoration, categories, items, materials,
    address, comuna, floor, notes, contact_name, contact_email, contact_phone,
    estimated_price, wants_moving, moving_booking_id
  ) values (
    v_user, v_day, v_slot,
    coalesce((p->>'wants_painting')::boolean, false), coalesce((p->>'wants_restoration')::boolean, false),
    coalesce(array(select jsonb_array_elements_text(p->'categories')), '{}'),
    coalesce(p->'items', '[]'::jsonb), coalesce((p->>'materials')::boolean, false),
    p->>'address', p->>'comuna', (p->>'floor')::int, nullif(p->>'notes', ''),
    p->>'contact_name', nullif(p->>'contact_email', ''), p->>'contact_phone',
    (p->>'estimated_price')::int, coalesce((p->>'wants_moving')::boolean, false), v_booking
  )
  returning id into v_id;

  if v_booking is not null then
    update public.bookings set wants_restoration = true where id = v_booking;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.create_restoration_request(jsonb) from public, anon, authenticated;

-- 4. Trabajos de ejemplo de instalaciones y armado (precios de ejemplo, se editan en el admin)
insert into public.restoration_services
  (slug, category, name, description, includes, unit, unit_price, min_qty, est_days, sort_order) values
  ('instalacion-tv', 'instalacion', 'Instalación de televisores',
   'TV en muro con soporte fijo o móvil.',
   '{"Perforación y anclaje","Nivelado","Orden de cables"}', 'unidad', 30000, 1, 0.5, 20),
  ('armado-muebles', 'instalacion', 'Armado de muebles',
   'Closets, escritorios, repisas, camas y más.',
   '{"Armado completo","Anclaje a muro si hace falta","Retiro de embalajes"}', 'unidad', 25000, 1, 0.5, 21),
  ('soportes-accesorios', 'instalacion', 'Soportes y accesorios',
   'Repisas, cortinas, espejos, cuadros y accesorios de baño.',
   '{"Perforación y anclaje","Nivelado"}', 'unidad', 12000, 1, 0.5, 22),
  ('instalacion-electro', 'instalacion', 'Lavadoras y electrodomésticos',
   'Lavadoras, secadoras, lavavajillas, hornos y campanas.',
   '{"Conexión de agua y desagüe","Prueba de funcionamiento"}', 'unidad', 25000, 1, 0.5, 23),
  ('instalacion-dispositivos', 'instalacion', 'Cámaras, alarmas y smart home',
   'Cámaras de seguridad, alarmas, timbres y enchufes inteligentes.',
   '{"Instalación y configuración","Conexión a tu celular"}', 'unidad', 30000, 1, 0.5, 24),
  ('otros-montajes', 'instalacion', 'Otros trabajos de instalación y montaje',
   'Lo que necesites instalar o montar en tu casa.',
   '{"Herramientas incluidas","Te cotizamos por WhatsApp si es más grande"}', 'hora', 15000, 1, 0.5, 25)
on conflict (slug) do nothing;
