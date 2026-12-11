-- =============================================================
-- SERVICIO DE RESTAURACIÓN (incluye pintura)
-- Funciona igual que mudanzas: página pública (/restauracion), cotizador
-- con agenda (/restauracion/cotizar) y admin (/admin/restauracion).
-- Dentro del servicio el cliente elige pintura, restauración o ambas.
-- Mudanza y restauración se pueden pedir por separado o juntas
-- (restoration_requests.moving_booking_id une las dos solicitudes).
-- Se puede correr más de una vez sin problema.
-- =============================================================

-- -------------------------------------------------------------
-- 1. Nueva sección del admin para los roles del equipo
-- -------------------------------------------------------------
alter table public.admin_roles drop constraint if exists admin_roles_sections_check;
alter table public.admin_roles add constraint admin_roles_sections_check
  check (sections <@ array['productos','pedidos','vendedores','portada','recomendador','mudanzas','despacho','reparto','restauracion']::text[]);

-- -------------------------------------------------------------
-- 2. Trabajos que se ofrecen (tarjetas de precios y opciones del cotizador)
-- category: pintura | restauracion
-- unit: m2 | unidad | ambiente | trabajo (precio fijo)
-- -------------------------------------------------------------
create table if not exists public.restoration_services (
  slug text primary key,
  category text not null check (category in ('pintura', 'restauracion')),
  name text not null,
  description text not null default '',
  includes text[] not null default '{}',
  unit text not null default 'unidad' check (unit in ('m2', 'unidad', 'ambiente', 'trabajo')),
  unit_price int not null check (unit_price >= 0),
  min_qty int not null default 1 check (min_qty >= 1),
  est_days numeric(4,1) not null default 1,
  sort_order int not null default 0,
  active boolean not null default true
);

-- -------------------------------------------------------------
-- 3. Ajustes (una sola fila): horarios, cupos, recargos y WhatsApp
-- -------------------------------------------------------------
create table if not exists public.restoration_settings (
  id int primary key default 1 check (id = 1),
  materials_pct int not null default 25,          -- si nosotros ponemos pintura y materiales: % del trabajo
  weekend_surcharge_pct int not null default 15,  -- recargo sábado
  min_price int not null default 40000,           -- precio mínimo de un trabajo
  slot_times text[] not null default '{09:00,15:00}',
  crews_per_slot int not null default 1,
  closed_weekdays int[] not null default '{0}',
  min_notice_hours int not null default 24,
  booking_days_ahead int not null default 60,
  whatsapp text                                    -- si está vacío se usa el de mudanzas
);
insert into public.restoration_settings (id) values (1) on conflict do nothing;

-- -------------------------------------------------------------
-- 4. Solicitudes de restauración
-- items: [{slug, name, category, unit, qty, unit_price, amount}]
-- -------------------------------------------------------------
create table if not exists public.restoration_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  day date not null,
  slot_time text not null,
  wants_painting boolean not null default false,
  wants_restoration boolean not null default false,
  items jsonb not null default '[]',
  materials boolean not null default false,
  address text not null,
  comuna text not null,
  floor int not null default 1 check (floor between 1 and 40),
  notes text,
  contact_name text not null,
  contact_email text,
  contact_phone text not null,
  estimated_price int not null check (estimated_price >= 0),
  status text not null default 'requested'
    check (status in ('requested', 'confirmed', 'completed', 'cancelled')),
  wants_moving boolean not null default false,
  moving_booking_id uuid references public.bookings (id) on delete set null,
  source text not null default 'web' check (source in ('web', 'admin')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (wants_painting or wants_restoration)
);
create index if not exists restoration_requests_day_idx
  on public.restoration_requests (day, slot_time) where status in ('requested', 'confirmed');
create index if not exists restoration_requests_user_idx on public.restoration_requests (user_id, created_at desc);
create index if not exists restoration_requests_booking_idx on public.restoration_requests (moving_booking_id);

-- La mudanza puede pedir restauración también
alter table public.bookings add column if not exists wants_restoration boolean not null default false;

-- -------------------------------------------------------------
-- 5. Disponibilidad (usa los mismos "Días sin atención" de la agenda de mudanzas)
-- -------------------------------------------------------------
create or replace function public.get_restoration_availability(p_from date, p_to date)
returns table (day date, slot_time text, remaining int)
language sql
stable
security definer
set search_path = ''
as $$
  with s as (select * from public.restoration_settings where id = 1),
  days as (
    select d::date as day
    from generate_series(
      greatest(p_from, (now() at time zone 'America/Santiago')::date),
      least(p_to, (now() at time zone 'America/Santiago')::date + (select booking_days_ahead from s)),
      interval '1 day'
    ) d
  ),
  slots as (
    select days.day, t as slot_time
    from days, s, unnest(s.slot_times) t
    where extract(dow from days.day)::int <> all (s.closed_weekdays)
      and not exists (select 1 from public.blocked_dates b where b.day = days.day)
      and ((days.day + t::time) at time zone 'America/Santiago')
          > now() + make_interval(hours => (select min_notice_hours from s))
  )
  select slots.day, slots.slot_time,
         greatest(0, (select crews_per_slot from s) - count(r.id))::int as remaining
  from slots
  left join public.restoration_requests r
    on r.day = slots.day and r.slot_time = slots.slot_time and r.status in ('requested', 'confirmed')
  group by slots.day, slots.slot_time
  order by slots.day, slots.slot_time;
$$;
grant execute on function public.get_restoration_availability(date, date) to anon, authenticated;

-- -------------------------------------------------------------
-- 6. Crear solicitud desde la web (la llama el servidor con la clave de servicio)
-- Devuelve null si el horario se acaba de ocupar.
-- Solo une la solicitud a una mudanza que sea de la misma persona.
-- -------------------------------------------------------------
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
    user_id, day, slot_time, wants_painting, wants_restoration, items, materials,
    address, comuna, floor, notes, contact_name, contact_email, contact_phone,
    estimated_price, wants_moving, moving_booking_id
  ) values (
    v_user, v_day, v_slot, (p->>'wants_painting')::boolean, (p->>'wants_restoration')::boolean,
    coalesce(p->'items', '[]'::jsonb), (p->>'materials')::boolean,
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

-- Une una mudanza recién creada con una solicitud de restauración de la misma persona
create or replace function public.link_restoration_to_booking(p_request uuid, p_booking uuid, p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.restoration_requests r
  set moving_booking_id = p_booking
  where r.id = p_request and r.user_id = p_user
    and exists (select 1 from public.bookings b where b.id = p_booking and b.user_id = p_user);
  update public.bookings b
  set wants_restoration = true
  where b.id = p_booking and b.user_id = p_user
    and exists (select 1 from public.restoration_requests r where r.id = p_request and r.user_id = p_user);
$$;
revoke execute on function public.link_restoration_to_booking(uuid, uuid, uuid) from public, anon, authenticated;

-- -------------------------------------------------------------
-- 7. Permisos (RLS)
-- -------------------------------------------------------------
alter table public.restoration_services enable row level security;
alter table public.restoration_settings enable row level security;
alter table public.restoration_requests enable row level security;

drop policy if exists "restauracion servicios visibles" on public.restoration_services;
create policy "restauracion servicios visibles" on public.restoration_services
  for select using (active or public.can_admin('restauracion'));
drop policy if exists "admin gestiona servicios restauracion" on public.restoration_services;
create policy "admin gestiona servicios restauracion" on public.restoration_services
  for all to authenticated using (public.can_admin('restauracion')) with check (public.can_admin('restauracion'));

drop policy if exists "restauracion ajustes visibles" on public.restoration_settings;
create policy "restauracion ajustes visibles" on public.restoration_settings
  for select using (true);
drop policy if exists "admin edita ajustes restauracion" on public.restoration_settings;
create policy "admin edita ajustes restauracion" on public.restoration_settings
  for update to authenticated using (public.can_admin('restauracion')) with check (public.can_admin('restauracion'));

drop policy if exists "ver mis solicitudes de restauracion" on public.restoration_requests;
create policy "ver mis solicitudes de restauracion" on public.restoration_requests
  for select to authenticated
  using (user_id = auth.uid() or public.can_admin('restauracion') or public.can_admin('mudanzas'));
drop policy if exists "admin crea solicitudes restauracion" on public.restoration_requests;
create policy "admin crea solicitudes restauracion" on public.restoration_requests
  for insert to authenticated with check (public.can_admin('restauracion'));
drop policy if exists "admin edita solicitudes restauracion" on public.restoration_requests;
create policy "admin edita solicitudes restauracion" on public.restoration_requests
  for update to authenticated using (public.can_admin('restauracion')) with check (public.can_admin('restauracion'));

-- Quien ve restauración puede ver los datos de la mudanza unida (solo lectura)
drop policy if exists "restauracion ve mudanzas" on public.bookings;
create policy "restauracion ve mudanzas" on public.bookings
  for select to authenticated using (public.can_admin('restauracion'));

-- -------------------------------------------------------------
-- 8. Banners y fotos en la página de restauración (/admin/paginas)
-- -------------------------------------------------------------
alter table public.home_banners drop constraint if exists home_banners_page_check;
alter table public.home_banners
  add constraint home_banners_page_check check (page in ('portada', 'mudanzas', 'conocenos', 'restauracion'));

drop policy if exists "banners visibles" on public.home_banners;
create policy "banners visibles" on public.home_banners
  for select using (
    active or public.can_admin('portada')
    or (page in ('mudanzas', 'conocenos') and public.can_admin('mudanzas'))
    or (page = 'restauracion' and public.can_admin('restauracion'))
  );
drop policy if exists "admin gestiona banners" on public.home_banners;
create policy "admin gestiona banners" on public.home_banners
  for all to authenticated
  using (
    public.can_admin('portada')
    or (page in ('mudanzas', 'conocenos') and public.can_admin('mudanzas'))
    or (page = 'restauracion' and public.can_admin('restauracion'))
  )
  with check (
    public.can_admin('portada')
    or (page in ('mudanzas', 'conocenos') and public.can_admin('mudanzas'))
    or (page = 'restauracion' and public.can_admin('restauracion'))
  );

drop policy if exists "banners sube fotos" on storage.objects;
create policy "banners sube fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'products' and name like 'banners/%'
    and (public.can_admin('portada') or public.can_admin('mudanzas') or public.can_admin('restauracion')));
drop policy if exists "banners borra fotos" on storage.objects;
create policy "banners borra fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'products' and name like 'banners/%'
    and (public.can_admin('portada') or public.can_admin('mudanzas') or public.can_admin('restauracion')));

alter table public.moving_works drop constraint if exists moving_works_page_check;
alter table public.moving_works
  add constraint moving_works_page_check check (page in ('conocenos', 'mudanzas', 'restauracion'));

drop policy if exists "trabajos visibles" on public.moving_works;
create policy "trabajos visibles" on public.moving_works
  for select using (
    active or (page <> 'restauracion' and public.can_admin('mudanzas'))
    or (page = 'restauracion' and public.can_admin('restauracion'))
  );
drop policy if exists "admin gestiona trabajos" on public.moving_works;
create policy "admin gestiona trabajos" on public.moving_works
  for all to authenticated
  using ((page <> 'restauracion' and public.can_admin('mudanzas')) or (page = 'restauracion' and public.can_admin('restauracion')))
  with check ((page <> 'restauracion' and public.can_admin('mudanzas')) or (page = 'restauracion' and public.can_admin('restauracion')));

drop policy if exists "mudanzas sube fotos de trabajos" on storage.objects;
create policy "mudanzas sube fotos de trabajos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'products' and name like 'trabajos/%' and (public.can_admin('mudanzas') or public.can_admin('restauracion')));
drop policy if exists "mudanzas borra fotos de trabajos" on storage.objects;
create policy "mudanzas borra fotos de trabajos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'products' and name like 'trabajos/%' and (public.can_admin('mudanzas') or public.can_admin('restauracion')));

-- -------------------------------------------------------------
-- 9. Trabajos de ejemplo (se editan en Admin → Restauración → Servicios y precios)
-- -------------------------------------------------------------
insert into public.restoration_services
  (slug, category, name, description, includes, unit, unit_price, min_qty, est_days, sort_order) values
  ('pintura-interior', 'pintura', 'Pintura interior',
   'Muros de living, dormitorios y pasillos.',
   '{"Protección de pisos y muebles","Reparación de pequeñas grietas","2 manos de pintura"}', 'm2', 4500, 10, 1, 1),
  ('pintura-cielos', 'pintura', 'Pintura de cielos',
   'Cielos de departamentos y casas.',
   '{"Protección de pisos y muebles","2 manos de pintura"}', 'm2', 5500, 10, 1, 2),
  ('pintura-exterior', 'pintura', 'Pintura exterior y fachadas',
   'Fachadas, rejas y muros exteriores.',
   '{"Limpieza de la superficie","Pintura para exterior","2 manos"}', 'm2', 6500, 15, 2, 3),
  ('pintura-puertas', 'pintura', 'Puertas y ventanas',
   'Lijado y pintura o barniz por pieza.',
   '{"Lijado","Fondo","2 manos"}', 'unidad', 25000, 1, 1, 4),
  ('restauracion-mueble', 'restauracion', 'Restauración de muebles de madera',
   'Cómodas, mesas, aparadores y veladores.',
   '{"Limpieza y lijado","Reparación de piezas sueltas","Barniz o tinte a elección"}', 'unidad', 60000, 1, 3, 5),
  ('restauracion-silla', 'restauracion', 'Restauración de sillas',
   'Sillas de madera: encolado, lijado y terminación.',
   '{"Encolado de uniones","Lijado","Terminación"}', 'unidad', 25000, 1, 2, 6),
  ('retapizado', 'restauracion', 'Retapizado',
   'Sillas, sillones y cabeceras.',
   '{"Retiro de tela antigua","Espuma nueva si hace falta","Tela a elección"}', 'unidad', 45000, 1, 3, 7),
  ('piso-madera', 'restauracion', 'Pulido y barnizado de pisos',
   'Pisos de madera y parquet.',
   '{"Pulido","Reparación de tablas sueltas","Barniz"}', 'm2', 9000, 10, 2, 8)
on conflict (slug) do nothing;
