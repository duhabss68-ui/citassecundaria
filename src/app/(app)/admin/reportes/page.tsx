import type { Metadata } from "next";
import { FileSpreadsheet, FileDown, KeyRound, QrCode, CalendarDays } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { addDays, schoolDate } from "@/lib/datetime";
import { NotebookArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Reportes" };

export default async function ReportsPage() {
  await requireSession(["admin"]);
  const today = schoolDate();
  return (
    <>
      <PageHeader tone="sky" art={<NotebookArt className="w-20" />} title="Reportes y exportaciones" description="Descarga información institucional en Excel o PDF." />
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="size-5 text-ink" /> Citas por periodo</CardTitle>
            <CardDescription>Listado completo con estado, docente, estudiante, motivo y folio.</CardDescription></CardHeader>
          <CardContent>
            <form className="space-y-3" action="/api/reportes/citas" method="get">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-medium">Desde<Input type="date" name="desde" defaultValue={addDays(today, -30)} className="mt-1" /></label>
                <label className="text-sm font-medium">Hasta<Input type="date" name="hasta" defaultValue={addDays(today, 30)} className="mt-1" /></label>
              </div>
              <Button type="submit"><FileSpreadsheet /> Descargar Excel</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><FileDown className="size-5 text-[#c2255c]" /> Estadísticas de participación</CardTitle>
            <CardDescription>Reporte PDF con indicadores, motivos y participación por grupo.</CardDescription></CardHeader>
          <CardContent>
            <form className="space-y-3" action="/api/reportes/estadisticas" method="get" target="_blank">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-medium">Desde<Input type="date" name="desde" defaultValue={addDays(today, -90)} className="mt-1" /></label>
                <label className="text-sm font-medium">Hasta<Input type="date" name="hasta" defaultValue={today} className="mt-1" /></label>
              </div>
              <Button type="submit" variant="outline"><FileDown /> Generar PDF</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-5 text-tangerine" /> Códigos de vinculación</CardTitle>
            <CardDescription>Excel por grupo para imprimir y entregar a cada familia (información confidencial).</CardDescription></CardHeader>
          <CardContent><Button asChild variant="outline"><a href="/api/reportes/codigos"><FileSpreadsheet /> Descargar códigos</a></Button></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><QrCode className="size-5 text-ink" /> Código QR de acceso</CardTitle>
            <CardDescription>Cartel imprimible para que las familias entren a la plataforma desde su celular.</CardDescription></CardHeader>
          <CardContent className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/qr" alt="Código QR de acceso a la plataforma" className="size-28 rounded-xl border-2 border-ink bg-white p-2" />
            <div className="flex flex-col gap-2">
              <Button asChild variant="outline" size="sm"><a href="/qr?formato=png" download="severo-conecta-qr.png">Descargar PNG</a></Button>
              <Button asChild variant="outline" size="sm"><a href="/api/reportes/cartel-qr" target="_blank" rel="noopener">Cartel PDF</a></Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
