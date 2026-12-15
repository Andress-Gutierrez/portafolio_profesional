"use client";

import { useEffect, useRef } from "react";
import { touchAdminSession } from "@/app/actions/admin-session";

const THROTTLE_MS = 60_000;

/**
 * Avisa al servidor de actividad humana real: al montar el panel y con gestos
 * (clic, tecla). No hay temporizador: un refresco automático no debe renovar el
 * plazo de 30 minutos.
 */
export function ActivityPing() {
  const lastPing = useRef(0);

  useEffect(() => {
    let cancelled = false;

    const ping = async () => {
      const now = Date.now();
      if (now - lastPing.current < THROTTLE_MS) return;
      lastPing.current = now;

      try {
        const result = await touchAdminSession();
        if (!cancelled && !result.ok && result.expired) {
          window.location.assign("/login?expired=1");
        }
      } catch {
        // Si falla la red, el siguiente intento lo resolverá.
      }
    };

    void ping();

    window.addEventListener("pointerdown", ping, { passive: true });
    window.addEventListener("keydown", ping);

    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", ping);
      window.removeEventListener("keydown", ping);
    };
  }, []);

  return null;
}
