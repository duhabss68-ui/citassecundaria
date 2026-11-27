"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchSlots } from "@/lib/appointment-actions";
import { createClient } from "@/lib/supabase/client";
import { addDays, schoolDate } from "@/lib/datetime";
import type { Slot } from "@/lib/types";

/**
 * Disponibilidad de un docente, sincronizada en tiempo real:
 * - escucha el canal `availability:<docente>` (difusión desde la base de datos);
 * - vuelve a consultar al recuperar el foco y cada 45 s como respaldo.
 * La validación definitiva siempre ocurre en el servidor al reservar.
 */
export function useAvailability(opts: { teacherId: string | null; studentId: string | null; days: number; excludeAppointment?: string }) {
  const { teacherId, studentId, days, excludeAppointment } = opts;
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changedAt, setChangedAt] = useState<number>(0);
  const seq = useRef(0);

  const load = useCallback(async (silent = false) => {
    if (!teacherId) return;
    const id = ++seq.current;
    if (!silent) setLoading(true);
    const from = schoolDate();
    const r = await fetchSlots({ teacherId, studentId, from, to: addDays(from, Math.min(days, 62)), excludeAppointment });
    if (id !== seq.current) return;
    if (r.ok) { setSlots(r.data ?? []); setError(null); } else setError(r.error);
    setLoading(false);
  }, [teacherId, studentId, days, excludeAppointment]);

  useEffect(() => { setSlots([]); load(); }, [load]);

  useEffect(() => {
    if (!teacherId) return;
    const supabase = createClient();
    const channel = supabase.channel(`availability:${teacherId}`)
      .on("broadcast", { event: "availability_changed" }, () => { setChangedAt(Date.now()); load(true); })
      .subscribe();
    const onFocus = () => load(true);
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(() => document.visibilityState === "visible" && load(true), 45_000);
    return () => { supabase.removeChannel(channel); window.removeEventListener("focus", onFocus); window.clearInterval(timer); };
  }, [teacherId, load]);

  const byDate = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) {
      const d = schoolDate(s.starts_at);
      m.set(d, [...(m.get(d) ?? []), s]);
    }
    return m;
  }, [slots]);

  return { slots, byDate, loading, error, reload: load, changedAt };
}
