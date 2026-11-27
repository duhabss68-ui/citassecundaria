import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CalendarCheck2, CalendarX2, CalendarClock, Megaphone, AlarmClock, ShieldCheck, Inbox, Send } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ActionButton } from "@/components/app/action-button";
import { markNotificationsRead } from "@/lib/appointment-actions";
import { relativeFromNow } from "@/lib/datetime";
import type { Notification } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MarkReadOnView } from "./mark-read";

export const metadata: Metadata = { title: "Notificaciones" };

const ICON: Record<string, { icon: typeof Bell; tone: string }> = {
  appointment_requested: { icon: Inbox, tone: "bg-amber-50 text-amber-600" },
  appointment_invited: { icon: Send, tone: "bg-brand-50 text-brand" },
  appointment_confirmed: { icon: CalendarCheck2, tone: "bg-emerald-50 text-emerald-600" },
  appointment_rejected: { icon: CalendarX2, tone: "bg-rose-50 text-rose-600" },
  appointment_cancelled: { icon: CalendarX2, tone: "bg-slate-100 text-slate-600" },
  appointment_rescheduled: { icon: CalendarClock, tone: "bg-violet-50 text-violet-600" },
  appointment_reminder: { icon: AlarmClock, tone: "bg-sky-50 text-sky-600" },
  announcement: { icon: Megaphone, tone: "bg-accent-50 text-accent" },
  account_status: { icon: ShieldCheck, tone: "bg-emerald-50 text-emerald-600" },
  link_status: { icon: ShieldCheck, tone: "bg-emerald-50 text-emerald-600" },
};

export default async function NotificationsPage() {
  await requireSession();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as Notification[];
  const unread = rows.filter((n) => !n.read_at);

  return (
    <>
      <PageHeader title="Notificaciones" description="Confirmaciones, cambios, recordatorios y avisos de la escuela."
        actions={unread.length > 0 && <ActionButton variant="outline" action={() => markNotificationsRead()}>Marcar todas como leídas</ActionButton>} />
      {rows.length === 0 ? <EmptyState icon={Bell} title="Sin notificaciones" description="Aquí verás cada novedad sobre tus citas." /> : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-soft">
          {rows.map((n) => {
            const meta = ICON[n.kind] ?? { icon: Bell, tone: "bg-slate-100 text-slate-600" };
            const content = (
              <div className={cn("flex gap-4 p-4 transition-colors hover:bg-slate-50", !n.read_at && "bg-brand-50/40")}>
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", meta.tone)}><meta.icon className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className={cn("leading-snug", !n.read_at ? "font-semibold" : "font-medium")}>{n.title}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{relativeFromNow(n.created_at)}</p>
                </div>
                {!n.read_at && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-accent" aria-label="No leída" />}
              </div>
            );
            return <li key={n.id}>{n.link ? <Link href={n.link}>{content}</Link> : content}</li>;
          })}
        </ul>
      )}
      <MarkReadOnView ids={unread.map((n) => n.id)} />
    </>
  );
}
