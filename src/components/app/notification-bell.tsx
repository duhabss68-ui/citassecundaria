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
    <Link href="/notificaciones" className="relative grid size-11 place-items-center rounded-full border-2 border-ink bg-white text-ink shadow-[0_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
      aria-label={unread ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}>
      <Bell className="size-[22px]" aria-hidden />
      {unread > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid min-w-[22px] place-items-center rounded-full border-2 border-ink bg-rose px-1 text-[11px] font-extrabold leading-[18px] text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
