"use client";
import { useEffect } from "react";
import { markNotificationsRead } from "@/lib/appointment-actions";

/** Marca como leídas las notificaciones mostradas, tras unos segundos en pantalla. */
export function MarkReadOnView({ ids }: { ids: string[] }) {
  useEffect(() => {
    if (!ids.length) return;
    const t = setTimeout(() => { markNotificationsRead(ids); }, 2500);
    return () => clearTimeout(t);
  }, [ids]);
  return null;
}
