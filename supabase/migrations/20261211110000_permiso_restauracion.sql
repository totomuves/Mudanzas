-- =============================================================
-- Los administradores totales también tienen la sección "restauracion".
-- (La migración 20261211100000_restauracion.sql la creó, pero la lista
-- fija de secciones de los administradores no la incluía: el menú la
-- escondía y la base de datos no les daba permiso.)
-- Se puede correr más de una vez sin problema.
-- =============================================================
create or replace function public.admin_sections()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when p.is_admin then array['productos','pedidos','vendedores','portada','recomendador','mudanzas','despacho','reparto','restauracion','equipo']::text[]
      else coalesce(r.sections, '{}'::text[])
    end
    from public.profiles p
    left join public.admin_roles r on r.id = p.admin_role_id
    where p.id = auth.uid()
  ), '{}'::text[]);
$$;
