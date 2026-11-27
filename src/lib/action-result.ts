/** Resultado uniforme de Server Actions para formularios y botones. */
export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; code?: string };

interface PgError { message?: string; code?: string; hint?: string; details?: string }

/** Traduce errores de PostgREST/Postgres a mensajes comprensibles. */
export function fromDbError(error: PgError | null | undefined, fallback = "No fue posible completar la operación."): ActionResult<never> {
  if (!error) return { ok: false, error: fallback };
  // Errores de negocio lanzados por las RPC (P0001) ya traen un mensaje en español
  if (error.code === "P0001" && error.message) return { ok: false, error: error.message, code: error.hint };
  if (error.code === "42501") return { ok: false, error: error.message?.match(/[áéíóúñ]/i) ? error.message : "No tienes permiso para realizar esta acción.", code: "forbidden" };
  if (error.code === "23505") return { ok: false, error: "Ya existe un registro con esos datos.", code: "duplicate" };
  if (error.code === "23P01") return { ok: false, error: "El horario se empalma con otro registro.", code: "overlap" };
  if (error.code === "23514") return { ok: false, error: "Algún dato no tiene el formato correcto.", code: "check" };
  if (error.code === "23503") return { ok: false, error: "El registro está en uso y no puede eliminarse.", code: "in_use" };
  console.error("[db]", error);
  return { ok: false, error: fallback };
}

export function fieldErrorsFromZod(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "form");
    out[key] ??= i.message;
  }
  return out;
}
