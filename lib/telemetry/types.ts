/**
 * Contrato de respuesta de la RPC `get_portfolio_metrics()`.
 * Ver `supabase/functions.sql` y CONTEXTO.md § Telemetría del portafolio.
 */

export interface MetricsPeriod {
  views: number;
  sessions: number;
}

export interface MetricsDay {
  /** Fecha en formato YYYY-MM-DD (America/Bogota). */
  day: string;
  views: number;
  sessions: number;
}

/** Uso de PostgreSQL medido por la propia base (Fase 1.6a). */
export interface DatabaseUsage {
  database_bytes: number;
  /** Referencia del plan: 500 MB en bytes. */
  limit_bytes: number;
  telemetry_table_bytes: number;
  telemetry_index_bytes: number;
  event_count: number;
  /** ISO 8601. `null` si la tabla está vacía. */
  oldest_event_at: string | null;
  /** ISO 8601 del momento de la consulta. */
  measured_at: string;
}

export interface PortfolioMetrics {
  /** Total acumulado. */
  total: MetricsPeriod;
  /** Solo el día de hoy. */
  today: MetricsPeriod;
  /** Últimos siete días, orden ascendente por fecha. */
  daily: MetricsDay[];
  /** Opcional: el backend anterior no lo devuelve y la tarjeta muestra el fallback. */
  database_usage?: DatabaseUsage;
}
