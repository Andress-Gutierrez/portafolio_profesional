import type { DatabaseUsage } from "@/lib/telemetry/types";
import { UsageBar } from "./usage-bar";

const TIME_ZONE = "America/Bogota";
const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/** Tamaño legible; con `decimals` fijo se usa para el detalle preciso. */
function formatBytes(bytes: number, decimals?: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";

  const unit = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    BYTE_UNITS.length - 1,
  );
  const value = bytes / 1024 ** unit;
  const digits =
    decimals ?? (value >= 10 || Number.isInteger(value) ? 0 : 1);

  return `${value.toFixed(digits)} ${BYTE_UNITS[unit]}`;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function toneFor(percent: number) {
  if (percent >= 80) return "red" as const;
  if (percent >= 50) return "yellow" as const;
  return "green" as const;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-gray-600 dark:text-gray-400">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

export function DatabaseUsageCard({ usage }: { usage?: DatabaseUsage }) {
  if (!usage) {
    return (
      <section className="mt-8 rounded-xl border border-gray-300 p-6 dark:border-gray-400">
        <h2 className="text-lg font-semibold">Supabase database</h2>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Database usage unavailable.
        </p>
      </section>
    );
  }

  const percent =
    usage.limit_bytes > 0 ? (usage.database_bytes / usage.limit_bytes) * 100 : 0;
  const percentLabel =
    percent > 0 && percent < 0.1 ? "< 0.1%" : `${percent.toFixed(1)}%`;
  const freeBytes = Math.max(0, usage.limit_bytes - usage.database_bytes);

  return (
    <section className="mt-8 rounded-xl border border-gray-300 p-6 dark:border-gray-400">
      <h2 className="text-lg font-semibold">Supabase database</h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
        Estimated database usage
      </p>

      <p className="mt-3 text-2xl font-bold">
        {formatBytes(usage.database_bytes)} of {formatBytes(usage.limit_bytes)}{" "}
        used
        <span className="text-base font-normal text-gray-600 dark:text-gray-400">
          {" · "}
          {percentLabel}
        </span>
      </p>

      <UsageBar
        fillPercent={Math.min(100, Math.max(0, percent))}
        percentLabel={percentLabel}
        tone={toneFor(percent)}
        preciseUsed={`${formatBytes(usage.database_bytes, 2)} (${usage.database_bytes.toLocaleString("en-US")} bytes)`}
        preciseFree={formatBytes(freeBytes, 2)}
      />

      <dl className="mt-5 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
        <Row label="Telemetry size">
          {formatBytes(usage.telemetry_table_bytes)} table +{" "}
          {formatBytes(usage.telemetry_index_bytes)} indexes
        </Row>
        <Row label="Events">{usage.event_count.toLocaleString("en-US")}</Row>
        <Row label="Oldest event">
          {usage.oldest_event_at ? formatDate(usage.oldest_event_at) : "No events yet"}
        </Row>
        <Row label="Measured">{formatDate(usage.measured_at)}</Row>
      </dl>

      <p className="mt-4 text-xs text-gray-600 dark:text-gray-400">
        Measured by PostgreSQL. The quota reference is the Usage panel in
        Supabase.
      </p>
    </section>
  );
}
