"use server";

import { createClient } from "@/lib/supabase/server";

export type AdminSessionResult = { ok: true } | { ok: false; expired: boolean };

function isExpired(error: { message?: string; code?: string } | null) {
  return Boolean(
    error &&
      (error.message?.includes("admin_session_expired") ||
        error.code === "PT401"),
  );
}

/** Registra la sesión del panel justo después de un login real. */
export async function startAdminSession(): Promise<AdminSessionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, expired: false };

  const { error } = await supabase.rpc("start_admin_session");

  return error ? { ok: false, expired: isExpired(error) } : { ok: true };
}

/** Renueva el plazo de 30 min tras una interacción explícita del administrador. */
export async function touchAdminSession(): Promise<AdminSessionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, expired: false };

  const { error } = await supabase.rpc("touch_admin_activity");

  return error ? { ok: false, expired: isExpired(error) } : { ok: true };
}
