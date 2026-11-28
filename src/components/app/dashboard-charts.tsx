"use client";
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REASONS } from "@/lib/constants";
import type { ReasonCategory } from "@/lib/types";

/* Paleta validada (CVD ΔE ≥ 18.3, visión normal ≥ 24): violeta del sello, verde y ámbar.
   Cada gráfica incluye su tabla de datos accesible. */
const SERIES = { total: "#7A5BC7", no_show: "#C08A2E", attended: "#2F7D4F" };
const GRID = "#E3E8EF";
const AXIS = { fontSize: 13, fill: "#566173", fontWeight: 500 };
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

interface Monthly { month: string; total: number; attended: number; no_show: number; cancelled: number }
interface ByGroup { group_id: string; label: string; students: number; students_with_meetings: number; appointments: number }

function TooltipBox({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-md">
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
      <summary className="cursor-pointer select-none text-[15px] font-semibold text-brand underline underline-offset-4">Ver datos en tabla</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr className="border-b border-line text-xs text-muted">{head.map((h) => <th key={h} className="py-1.5 pr-4 font-medium">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line/60">{r.map((c, j) => <td key={j} className="py-1.5 pr-4 tabular-nums">{c}</td>)}</tr>)}</tbody>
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
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 14, fontWeight: 700 }} formatter={(v: string) => <span style={{ color: "#18212F" }}>{v}</span>} />
                <Line type="monotone" dataKey="total" name="Solicitadas" stroke={SERIES.total} strokeWidth={2.5} dot={{ r: 4.5, strokeWidth: 2, stroke: "#fff", fill: SERIES.total }} activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }} />
                <Line type="monotone" dataKey="attended" name="Atendidas" stroke={SERIES.attended} strokeWidth={2.5} dot={{ r: 4.5, strokeWidth: 2, stroke: "#fff", fill: SERIES.attended }} activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }} />
                <Line type="monotone" dataKey="no_show" name="Inasistencias" stroke={SERIES.no_show} strokeWidth={2.5} dot={{ r: 4.5, strokeWidth: 2, stroke: "#fff", fill: SERIES.no_show }} activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }} />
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
                <Bar dataKey="total" name="Citas" fill={SERIES.total} radius={[0, 4, 4, 0]} maxBarSize={22}>
                  <LabelList dataKey="total" position="right" style={{ fontSize: 14, fill: "#18212F", fontWeight: 700 }} />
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
                <Bar dataKey="pct" name="% participación" fill={SERIES.attended} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="py-12 text-center text-sm text-muted">Registra grupos en el ciclo vigente.</p>}
        <DataTable head={["Grupo", "Estudiantes", "Con reunión", "% participación", "Citas"]} rows={rows.map((r) => [r.name, r.students, r.with, `${r.pct}%`, r.appts])} />
      </CardContent>
    </Card>
  );
}
