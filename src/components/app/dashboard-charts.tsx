"use client";
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REASONS } from "@/lib/constants";
import type { ReasonCategory } from "@/lib/types";

/* Paleta de la marca validada (CVD ΔE ≥ 12.1). Contraste < 3:1 con el fondo:
   por eso las marcas llevan contorno azul marino y cada gráfica su tabla. */
const SERIES = { total: "#1FB2EE", no_show: "#FF8A3D", attended: "#22C29A" };
const GRID = "#D9E6F2";
const AXIS = { fontSize: 13, fill: "#1B2A4A", fontWeight: 700 };
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

interface Monthly { month: string; total: number; attended: number; no_show: number; cancelled: number }
interface ByGroup { group_id: string; label: string; students: number; students_with_meetings: number; appointments: number }

function TooltipBox({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl border-[2.5px] border-ink bg-white px-3 py-2 text-sm shadow-[0_4px_0_var(--ink)]">
      <p className="mb-1 text-xs font-medium text-muted">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded" style={{ background: p.color }} />
          <span className="font-bold tabular-nums">{p.value}</span><span className="text-muted">{p.name}</span>
        </p>
      ))}
    </div>
  );
}

function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="inline-flex cursor-pointer select-none rounded-full border-2 border-ink bg-white px-3 py-1 font-display font-semibold text-ink shadow-[0_3px_0_var(--ink)]">Ver datos en tabla</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr className="border-b border-ink/25 text-xs text-muted">{head.map((h) => <th key={h} className="py-1.5 pr-4 font-medium">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-ink/25/60">{r.map((c, j) => <td key={j} className="py-1.5 pr-4 tabular-nums">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

export function MonthlyChart({ data }: { data: Monthly[] }) {
  const rows = data.map((d) => ({ ...d, label: `${MONTHS[Number(d.month.slice(5)) - 1]} ${d.month.slice(2, 4)}` }));
  return (
    <Card>
      <CardHeader><CardTitle>Evolución mensual de la participación</CardTitle><CardDescription>Citas solicitadas, atendidas e inasistencias por mes.</CardDescription></CardHeader>
      <CardContent>
        {rows.length ? (
          <div className="h-72" role="img" aria-label="Gráfica de líneas de citas por mes">
            <ResponsiveContainer>
              <LineChart data={rows} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip content={<TooltipBox />} cursor={{ stroke: "#94a3b8", strokeWidth: 1 }} />
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 14, fontWeight: 700 }} formatter={(v: string) => <span style={{ color: "#1B2A4A" }}>{v}</span>} />
                <Line type="monotone" dataKey="total" name="Solicitadas" stroke={SERIES.total} strokeWidth={3} dot={{ r: 5, strokeWidth: 2.5, stroke: "#1B2A4A", fill: SERIES.total }} activeDot={{ r: 7, stroke: "#1B2A4A", strokeWidth: 2.5 }} />
                <Line type="monotone" dataKey="attended" name="Atendidas" stroke={SERIES.attended} strokeWidth={3} dot={{ r: 5, strokeWidth: 2.5, stroke: "#1B2A4A", fill: SERIES.attended }} activeDot={{ r: 7, stroke: "#1B2A4A", strokeWidth: 2.5 }} />
                <Line type="monotone" dataKey="no_show" name="Inasistencias" stroke={SERIES.no_show} strokeWidth={3} dot={{ r: 5, strokeWidth: 2.5, stroke: "#1B2A4A", fill: SERIES.no_show }} activeDot={{ r: 7, stroke: "#1B2A4A", strokeWidth: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="py-16 text-center text-sm text-muted">Sin datos en el periodo seleccionado.</p>}
        <DataTable head={["Mes", "Solicitadas", "Atendidas", "Inasistencias", "Canceladas"]} rows={rows.map((r) => [r.label, r.total, r.attended, r.no_show, r.cancelled])} />
      </CardContent>
    </Card>
  );
}

export function ReasonsChart({ data }: { data: { reason: ReasonCategory; total: number }[] }) {
  const rows = data.map((d) => ({ name: REASONS[d.reason]?.label ?? d.reason, total: d.total }));
  return (
    <Card>
      <CardHeader><CardTitle>Motivos de atención más frecuentes</CardTitle></CardHeader>
      <CardContent>
        {rows.length ? (
          <div style={{ height: Math.max(160, rows.length * 40) }} role="img" aria-label="Gráfica de barras de motivos de atención">
            <ResponsiveContainer>
              <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }} barCategoryGap={8}>
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={190} tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip content={<TooltipBox />} cursor={{ fill: "#f1f5f9" }} />
                <Bar dataKey="total" name="Citas" fill={SERIES.total} stroke="#1B2A4A" strokeWidth={2} radius={[0, 8, 8, 0]} maxBarSize={24}>
                  <LabelList dataKey="total" position="right" style={{ fontSize: 14, fill: "#1B2A4A", fontWeight: 800 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="py-12 text-center text-sm text-muted">Sin datos.</p>}
        <DataTable head={["Motivo", "Citas"]} rows={rows.map((r) => [r.name, r.total])} />
      </CardContent>
    </Card>
  );
}

export function GroupsChart({ data }: { data: ByGroup[] }) {
  const rows = data.map((g) => ({
    name: g.label, pct: g.students ? Math.round((g.students_with_meetings / g.students) * 100) : 0,
    students: g.students, with: g.students_with_meetings, appts: g.appointments,
  }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Participación por grado y grupo</CardTitle>
        <CardDescription>% de estudiantes cuyas familias tuvieron al menos una reunión.</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <div className="h-72" role="img" aria-label="Gráfica de barras de participación por grupo">
            <ResponsiveContainer>
              <BarChart data={rows} margin={{ top: 16, right: 8, left: -16, bottom: 0 }} barCategoryGap="20%">
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip content={<TooltipBox />} cursor={{ fill: "#f1f5f9" }} />
                <Bar dataKey="pct" name="% participación" fill={SERIES.attended} stroke="#1B2A4A" strokeWidth={2} radius={[8, 8, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="py-12 text-center text-sm text-muted">Registra grupos en el ciclo vigente.</p>}
        <DataTable head={["Grupo", "Estudiantes", "Con reunión", "% participación", "Citas"]} rows={rows.map((r) => [r.name, r.students, r.with, `${r.pct}%`, r.appts])} />
      </CardContent>
    </Card>
  );
}
