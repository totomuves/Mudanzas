-- =============================================================
-- PÁGINA "CONÓCENOS" DE SERVICIOS PARA EL HOGAR (/hogar/conocenos)
-- Banners y fotos editables desde Admin → Banners y fotos, igual que la
-- Conócenos de mudanzas:
--   hogar_conocenos: banners y "Trabajos realizados"
--   hogar_equipo:    fotos del equipo (título = nombre, detalle = cargo)
-- Los maneja quien tiene la sección "restauracion" (Hogar) o "portada".
-- Necesita haber corrido antes 20261211100000_restauracion.sql.
-- Se puede correr más de una vez sin problema.
-- =============================================================

alter table public.home_banners drop constraint if exists home_banners_page_check;
alter table public.home_banners
  add constraint home_banners_page_check
  check (page in ('portada', 'mudanzas', 'conocenos', 'restauracion', 'hogar_conocenos'));

drop policy if exists "banners visibles" on public.home_banners;
create policy "banners visibles" on public.home_banners
  for select using (
    active or public.can_admin('portada')
    or (page in ('mudanzas', 'conocenos') and public.can_admin('mudanzas'))
    or (page in ('restauracion', 'hogar_conocenos') and public.can_admin('restauracion'))
  );
drop policy if exists "admin gestiona banners" on public.home_banners;
create policy "admin gestiona banners" on public.home_banners
  for all to authenticated
  using (
    public.can_admin('portada')
    or (page in ('mudanzas', 'conocenos') and public.can_admin('mudanzas'))
    or (page in ('restauracion', 'hogar_conocenos') and public.can_admin('restauracion'))
  )
  with check (
    public.can_admin('portada')
    or (page in ('mudanzas', 'conocenos') and public.can_admin('mudanzas'))
    or (page in ('restauracion', 'hogar_conocenos') and public.can_admin('restauracion'))
  );

alter table public.moving_works drop constraint if exists moving_works_page_check;
alter table public.moving_works
  add constraint moving_works_page_check
  check (page in ('conocenos', 'mudanzas', 'restauracion', 'hogar_conocenos', 'hogar_equipo'));

drop policy if exists "trabajos visibles" on public.moving_works;
create policy "trabajos visibles" on public.moving_works
  for select using (
    active
    or (page in ('conocenos', 'mudanzas') and public.can_admin('mudanzas'))
    or (page in ('restauracion', 'hogar_conocenos', 'hogar_equipo') and public.can_admin('restauracion'))
  );
drop policy if exists "admin gestiona trabajos" on public.moving_works;
create policy "admin gestiona trabajos" on public.moving_works
  for all to authenticated
  using (
    (page in ('conocenos', 'mudanzas') and public.can_admin('mudanzas'))
    or (page in ('restauracion', 'hogar_conocenos', 'hogar_equipo') and public.can_admin('restauracion'))
  )
  with check (
    (page in ('conocenos', 'mudanzas') and public.can_admin('mudanzas'))
    or (page in ('restauracion', 'hogar_conocenos', 'hogar_equipo') and public.can_admin('restauracion'))
  );
