-- ============================================================================
-- portafolio_profesional · Fase 1.6a — uso de la base en el dashboard
-- ============================================================================
-- Copia versionada de la FUNCIÓN QUE ABRE EL PANEL, no un respaldo de toda la
-- base. Contiene el cambio pendiente (renombrar + envolver) y, una vez
-- ejecutado, queda como registro de lo que hay en la base. No se ejecuta desde
-- el repo: se pega completo en Supabase → SQL Editor → New query → Run.
-- Los comentarios con `--` son para humanos; PostgreSQL los ignora.
--
-- ⚠️ SUPERADO EN PARTE POR `supabase/session-timeout.sql` (Fase 1.6b): ese
-- archivo reescribe get_portfolio_metrics() para añadir la caducidad por
-- inactividad. Este se conserva porque es el que documenta el renombrado
-- original a get_portfolio_metrics_core().
--
-- Estrategia: la función original NO se reescribe. Se renombra a
-- get_portfolio_metrics_core() y se crea un envoltorio con el mismo nombre que
-- la llama y le añade el bloque `database_usage`. Así la validación del UUID
-- del administrador y el resto de la lógica original quedan intactas.
--
-- Contrato resultante (mismo nombre, mismos argumentos, un campo más):
--   { total, today, daily, database_usage: {
--       database_bytes, limit_bytes, telemetry_table_bytes,
--       telemetry_index_bytes, event_count, oldest_event_at, measured_at } }
--
-- Ejecutar una sola vez. Es idempotente: si se vuelve a correr, no renombra de
-- nuevo y solo reemplaza el envoltorio.
-- ============================================================================

-- 1) Conservar la función original bajo otro nombre --------------------------
do $do$
begin
  if to_regprocedure('public.get_portfolio_metrics_core()') is null
     and to_regprocedure('public.get_portfolio_metrics()') is not null then
    execute 'alter function public.get_portfolio_metrics() rename to get_portfolio_metrics_core';
  end if;
end
$do$;

-- 2) Envoltorio: delega la autorización y las métricas en la original --------
create or replace function public.get_portfolio_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  base jsonb;
begin
  -- La función original valida el administrador y devuelve total/today/daily.
  -- Si la sesión no es la del administrador, lanza 42501 y aquí no se sigue.
  base := public.get_portfolio_metrics_core();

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

-- 3) Permisos: solo usuarios autenticados, nunca anónimos --------------------
revoke all on function public.get_portfolio_metrics() from public, anon;
grant execute on function public.get_portfolio_metrics() to authenticated;

-- La función original queda como detalle interno: el envoltorio la invoca como
-- su dueño, así que no necesita ser llamable por nadie más. Sin esto, PostgREST
-- también la expondría como /rest/v1/rpc/get_portfolio_metrics_core.
revoke all on function public.get_portfolio_metrics_core() from public, anon, authenticated;

-- 4) Refrescar la caché de esquema de la Data API ---------------------------
notify pgrst, 'reload schema';

-- ============================================================================
-- Verificación en el SQL Editor (la RPC no se puede probar aquí: valida el
-- UUID desde el token del usuario y el editor corre como `postgres`).
-- ============================================================================
-- select pg_database_size(current_database())        as database_bytes,
--        pg_relation_size('public.portfolio_events') as tabla_bytes,
--        pg_indexes_size('public.portfolio_events')  as indices_bytes,
--        (select count(*) from public.portfolio_events) as eventos;
