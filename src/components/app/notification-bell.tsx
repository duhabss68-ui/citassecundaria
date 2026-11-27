"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

/** Campana con contador en tiempo real (Supabase Realtime + RLS). */
export function NotificationBell({ userId, initialUnread }: { userId: string; initialUnread: number }) {
  const [unread, setUnread] = useState(initialUnread);
  const router = useRouter();

  useEffect(() => setUnread(initialUnread), [initialUnread]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload: { new: Record<string, unknown> }) => {
          const n = payload.new as unknown as { title: string; body: string; link: string | null };
          setUnread((u) => u + 1);
          toast(n.title, {
            description: n.body,
            action: n.link ? { label: "Ver", onClick: () => router.push(n.link!) } : undefined,
          });
          router.refresh();
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, router]);

  return (
    <Link href="/notificaciones" className="relative grid size-10 place-items-center rounded-full text-slate-600 hover:bg-slate-100"
      aria-label={unread ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}>
      <Bell className="size-[22px]" aria-hidden />
      {unread > 0 && (
        <span className="absolute right-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
