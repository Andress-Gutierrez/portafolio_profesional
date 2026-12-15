-- ============================================================================
-- portafolio_profesional · Fase 1.6b — caducidad de la sesión de administrador
-- ============================================================================
-- Regla: la sesión del panel caduca tras 30 minutos SIN actividad humana.
-- El reloj vive en PostgreSQL, no en el navegador, así que una llamada directa
-- a la RPC con un token todavía vigente tampoco devuelve datos.
--
-- Se pega completo en Supabase → SQL Editor → New query → Run.
-- Reemplaza a get_portfolio_metrics() de `supabase/functions.sql`.
-- Es idempotente: se puede volver a ejecutar.
--
-- Objetos que crea o redefine:
--   tabla      admin_activity              (histórico de sesiones, sin podar)
--   función    assert_admin_session()       interna
--   función    start_admin_session()        la llama el login
--   función    touch_admin_activity()       la llama el panel con gestos
--   función    get_portfolio_metrics()      redefinida: envuelve a _core + ventana
--
-- El plazo se cambia en un solo sitio: la constante de `assert_admin_session`.
-- ============================================================================

-- 1) Histórico de sesiones del panel ------------------------------------------
create table if not exists public.admin_activity (
  session_id   uuid primary key,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- RLS activo y sin políticas: solo entran las funciones SECURITY DEFINER.
alter table public.admin_activity enable row level security;
revoke all on table public.admin_activity from public, anon, authenticated;

-- 2) Utilidad interna: ¿sigue vigente la sesión del JWT? ----------------------
create or replace function public.assert_admin_session()
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  claims jsonb;
  sid    uuid;
  last   timestamptz;
begin
  claims := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
  sid    := nullif(claims ->> 'session_id', '')::uuid;

  if sid is null then
    raise exception 'admin_session_expired' using errcode = 'PT401';
  end if;

  select last_seen_at into last
    from public.admin_activity
   where session_id = sid;

  if last is null or now() - last > interval '30 minutes' then
    raise exception 'admin_session_expired' using errcode = 'PT401';
  end if;

  return sid;
end;
$fn$;

-- 3) Iniciar sesión: solo tras un login real ----------------------------------
create or replace function public.start_admin_session()
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  claims       jsonb;
  sid          uuid;
  reciente     boolean;
begin
  -- Autorización: la función original lanza 42501 si no es el administrador.
  perform public.get_portfolio_metrics_core();

  claims := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
  sid    := nullif(claims ->> 'session_id', '')::uuid;

  if sid is null then
    raise exception 'admin_session_expired' using errcode = 'PT401';
  end if;

  -- Un refresco de token NO cambia last_sign_in_at: solo un login real lo hace.
  select coalesce(u.last_sign_in_at > now() - interval '2 minutes', false)
    into reciente
    from auth.users u
   where u.id = auth.uid();

  if not coalesce(reciente, false) then
    raise exception 'admin_session_expired' using errcode = 'PT401';
  end if;

  insert into public.admin_activity (session_id, last_seen_at)
  values (sid, now())
  on conflict (session_id) do update set last_seen_at = now();

  return now();
end;
$fn$;

-- 4) Renovar el plazo: solo si ya estaba vigente ------------------------------
create or replace function public.touch_admin_activity()
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  sid uuid;
begin
  perform public.get_portfolio_metrics_core();

  -- Si la ventana ya venció, esto lanza: una sesión vencida no se resucita.
  sid := public.assert_admin_session();

  update public.admin_activity
     set last_seen_at = now()
   where session_id = sid;

  return now();
end;
$fn$;

-- 5) RPC del panel: envuelve a la original y aplica la ventana ----------------
create or replace function public.get_portfolio_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  base jsonb;
begin
  -- Autorización original (valida el UUID del administrador).
  base := public.get_portfolio_metrics_core();

  -- Caducidad por inactividad.
  perform public.assert_admin_session();

  return base || jsonb_build_object(
    'database_usage', jsonb_build_object(
      'database_bytes',        pg_database_size(current_database()),
      'limit_bytes',           524288000, -- 500 MB, referencia del plan Free
      'telemetry_table_bytes', pg_relation_size('public.portfolio_events'::regclass),
      'telemetry_index_bytes', pg_indexes_size('public.portfolio_events'::regclass),
      'event_count',           (select count(*) from public.portfolio_events),
      'oldest_event_at',       (select min(created_at) from public.portfolio_events),
      'measured_at',           now()
    )
  );
end;
$fn$;

-- 6) Permisos -----------------------------------------------------------------
revoke all on function public.get_portfolio_metrics()  from public, anon;
revoke all on function public.start_admin_session()    from public, anon;
revoke all on function public.touch_admin_activity()   from public, anon;
grant execute on function public.get_portfolio_metrics() to authenticated;
grant execute on function public.start_admin_session()   to authenticated;
grant execute on function public.touch_admin_activity()  to authenticated;

-- Internas: nadie las llama salvo las otras funciones, como su dueño.
revoke all on function public.assert_admin_session()          from public, anon, authenticated;
revoke all on function public.get_portfolio_metrics_core()    from public, anon, authenticated;

-- 7) Refrescar la caché de esquema de la Data API -----------------------------
notify pgrst, 'reload schema';

-- ============================================================================
-- Verificación en el SQL Editor (valida tras ejecutar):
-- ============================================================================
-- select proname from pg_proc
--  where pronamespace = 'public'::regnamespace
--    and proname in ('get_portfolio_metrics','get_portfolio_metrics_core',
--                    'start_admin_session','touch_admin_activity','assert_admin_session');
--
-- Para simular el vencimiento (luego recargar /dashboard):
-- update public.admin_activity set last_seen_at = now() - interval '31 minutes';
