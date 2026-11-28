import type { Metadata } from "next";
import { Megaphone, Pin } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Card } from "@/components/ui/card";
import { formatDayFull } from "@/lib/datetime";
import { MegaphoneArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Avisos escolares" };

export default async function AnnouncementsPage() {
  await requireSession();
  const supabase = await createClient();
  const { data } = await supabase.from("announcements").select("*").lte("published_at", new Date().toISOString())
    .order("pinned", { ascending: false }).order("published_at", { ascending: false }).limit(50);
  return (
    <>
      <PageHeader tone="tangerine" art={<MegaphoneArt className="w-20" />} title="Avisos escolares" description="Comunicados oficiales de la dirección." />
      {(data ?? []).length === 0 ? <EmptyState icon={Megaphone} title="Sin avisos" description="Cuando la escuela publique un aviso lo verás aquí." /> : (
        <div className="space-y-4">
          {data!.map((a) => (
            <Card key={a.id} className="p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border-2 border-ink bg-sun text-ink">{a.pinned ? <Pin className="size-5" /> : <Megaphone className="size-5" />}</span>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold leading-snug">{a.title}</h2>
                  <p className="text-xs text-muted">{formatDayFull(a.published_at)}</p>
                  <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink/80">{a.body}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
