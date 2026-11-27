"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchSlots } from "@/lib/appointment-actions";
import { createClient } from "@/lib/supabase/client";
import { addDays, schoolDate } from "@/lib/datetime";
import type { Slot } from "@/lib/types";

interface State { key: string; slots: Slot[]; error: string | null }

/**
 * Disponibilidad de un docente, sincronizada en tiempo real:
 * - escucha el canal `availability:<docente>` (difusión desde la base de datos);
 * - vuelve a consultar al recuperar el foco y cada 45 s como respaldo.
 * La validación definitiva siempre ocurre en el servidor al reservar.
 */
export function useAvailability(opts: { teacherId: string | null; studentId: string | null; days: number; excludeAppointment?: string }) {
  const { teacherId, studentId, days, excludeAppointment } = opts;
  const key = `${teacherId}|${studentId}|${days}|${excludeAppointment ?? ""}`;
  const [state, setState] = useState<State | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [changedAt, setChangedAt] = useState(0);
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!teacherId) return;
    const id = ++seq.current;
    const from = schoolDate();
    const r = await fetchSlots({ teacherId, studentId, from, to: addDays(from, Math.min(days, 62)), excludeAppointment });
    if (id !== seq.current) return;
    setState({ key, slots: r.ok ? r.data ?? [] : [], error: r.ok ? null : r.error });
    setRefreshing(false);
  }, [teacherId, studentId, days, excludeAppointment, key]);

  const reload = useCallback(() => { setRefreshing(true); return load(); }, [load]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!teacherId) return;
    const supabase = createClient();
    const channel = supabase.channel(`availability:${teacherId}`)
      .on("broadcast", { event: "availability_changed" }, () => { setChangedAt(Date.now()); void load(); })
      .subscribe();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(() => document.visibilityState === "visible" && load(), 45_000);
    return () => { supabase.removeChannel(channel); window.removeEventListener("focus", onFocus); window.clearInterval(timer); };
  }, [teacherId, load]);

  const current = state?.key === key ? state : null;
  const slots = useMemo(() => current?.slots ?? [], [current]);
  const byDate = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) {
      const d = schoolDate(s.starts_at);
      m.set(d, [...(m.get(d) ?? []), s]);
    }
    return m;
  }, [slots]);

  return { slots, byDate, loading: !!teacherId && (!current || refreshing), error: current?.error ?? null, reload, changedAt };
}
