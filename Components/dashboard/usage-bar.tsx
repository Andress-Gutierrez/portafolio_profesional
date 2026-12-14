"use client";

import { useId, useState } from "react";

type Tone = "green" | "yellow" | "red";

const FILL: Record<Tone, string> = {
  green: "bg-emerald-600",
  yellow: "bg-amber-500",
  red: "bg-red-600",
};

interface UsageBarProps {
  /** Porcentaje ya recortado a 0–100 para el relleno. */
  fillPercent: number;
  /** Texto accesible del porcentaje real, p. ej. "2.2%" o "< 0.1%". */
  percentLabel: string;
  tone: Tone;
  preciseUsed: string;
  preciseFree: string;
}

/**
 * Barra de uso con detalle emergente. El detalle aparece al pasar el mouse, al
 * enfocar con el teclado y al tocar, para que también funcione en móvil.
 */
export function UsageBar({
  fillPercent,
  percentLabel,
  tone,
  preciseUsed,
  preciseFree,
}: UsageBarProps) {
  const [shown, setShown] = useState(false);
  const tooltipId = useId();

  return (
    <div className="relative mt-3">
      <div
        role="progressbar"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fillPercent)}
        aria-valuetext={percentLabel}
        aria-describedby={tooltipId}
        onMouseEnter={() => setShown(true)}
        onMouseLeave={() => setShown(false)}
        onFocus={() => setShown(true)}
        onBlur={() => setShown(false)}
        onClick={() => setShown((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setShown(false);
        }}
        className="h-3 w-full cursor-help overflow-hidden rounded-full bg-gray-200 ring-1 ring-black/10 ring-inset outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:bg-slate-700 dark:ring-white/15 dark:focus-visible:ring-gray-100"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${FILL[tone]}`}
          style={{ width: `${fillPercent}%` }}
        />
      </div>

      <div
        id={tooltipId}
        role="tooltip"
        className={`pointer-events-none absolute bottom-full left-0 z-10 mb-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs whitespace-nowrap text-gray-900 shadow-lg transition-opacity dark:border-gray-700 dark:bg-slate-900 dark:text-gray-100 ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      >
        {preciseUsed} used · {preciseFree} free
      </div>
    </div>
  );
}
