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
import { BellArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Notificaciones" };

const ICON: Record<string, { icon: typeof Bell; tone: string }> = {
  appointment_requested: { icon: Inbox, tone: "bg-sun-soft text-tangerine" },
  appointment_invited: { icon: Send, tone: "bg-sky-soft text-ink" },
  appointment_confirmed: { icon: CalendarCheck2, tone: "bg-mint-soft text-mint-dark" },
  appointment_rejected: { icon: CalendarX2, tone: "bg-rose-soft text-[#c2255c]" },
  appointment_cancelled: { icon: CalendarX2, tone: "bg-sky-soft text-ink/80" },
  appointment_rescheduled: { icon: CalendarClock, tone: "bg-tangerine-soft text-ink" },
  appointment_reminder: { icon: AlarmClock, tone: "bg-sky-soft text-ink" },
  announcement: { icon: Megaphone, tone: "border-2 border-ink bg-sun text-ink" },
  account_status: { icon: ShieldCheck, tone: "bg-mint-soft text-mint-dark" },
  link_status: { icon: ShieldCheck, tone: "bg-mint-soft text-mint-dark" },
};

export default async function NotificationsPage() {
  await requireSession();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as Notification[];
  const unread = rows.filter((n) => !n.read_at);

  return (
    <>
      <PageHeader tone="sun" art={<BellArt className="w-20" />} title="Notificaciones" description="Confirmaciones, cambios, recordatorios y avisos de la escuela."
        actions={unread.length > 0 && <ActionButton variant="outline" action={() => markNotificationsRead()}>Marcar todas como leídas</ActionButton>} />
      {rows.length === 0 ? <EmptyState icon={Bell} title="Sin notificaciones" description="Aquí verás cada novedad sobre tus citas." /> : (
        <ul className="divide-y divide-mist overflow-hidden rounded-[22px] border-[2.5px] border-ink bg-surface shadow-[0_5px_0_var(--ink)]">
          {rows.map((n) => {
            const meta = ICON[n.kind] ?? { icon: Bell, tone: "bg-sky-soft text-ink/80" };
            const content = (
              <div className={cn("flex gap-4 p-4 transition-colors hover:bg-ice", !n.read_at && "bg-sky-soft")}>
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", meta.tone)}><meta.icon className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className={cn("leading-snug", !n.read_at ? "font-semibold" : "font-medium")}>{n.title}</p>
                  <p className="mt-0.5 text-sm text-ink/80">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{relativeFromNow(n.created_at)}</p>
                </div>
                {!n.read_at && <span className="mt-2 size-3 shrink-0 rounded-full border-2 border-ink bg-rose" aria-label="No leída" />}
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
