import type { Metadata } from "next";
import { Megaphone, Trash2, Pin } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ActionButton } from "@/components/app/action-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/datetime";
import { deleteAnnouncement } from "../actions";
import { AnnouncementForm } from "./form";
import { MegaphoneArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Avisos" };
const AUD = { all: "Toda la comunidad", guardians: "Familias", teachers: "Docentes" } as const;

export default async function AdminAnnouncements() {
  await requireSession(["admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("announcements").select("*").order("published_at", { ascending: false }).limit(50);
  return (
    <>
      <PageHeader tone="tangerine" art={<MegaphoneArt className="w-20" />} title="Avisos escolares" description="Publica comunicados. Se notifican al instante en la plataforma y por correo." />
      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <section className="space-y-3">
          {(data ?? []).length === 0 ? <EmptyState icon={Megaphone} title="Sin avisos publicados" /> : data!.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">{a.pinned && <Pin className="size-4 text-tangerine" />}<p className="font-semibold">{a.title}</p><Badge>{AUD[a.audience as keyof typeof AUD]}</Badge></div>
                  <p className="mt-1 line-clamp-3 text-sm text-ink/80">{a.body}</p>
                  <p className="mt-1 text-xs text-muted">{formatDate(a.published_at)}{a.expires_at && ` · vence ${formatDate(a.expires_at)}`}</p>
                </div>
                <ActionButton variant="ghost" size="icon" action={deleteAnnouncement.bind(null, a.id)} confirm="¿Eliminar el aviso?" aria-label="Eliminar"><Trash2 /></ActionButton>
              </div>
            </Card>
          ))}
        </section>
        <Card className="h-fit"><CardHeader><CardTitle>Nuevo aviso</CardTitle></CardHeader><CardContent><AnnouncementForm /></CardContent></Card>
      </div>
    </>
  );
}
