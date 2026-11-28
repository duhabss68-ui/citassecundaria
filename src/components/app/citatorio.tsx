import { Sello } from "./sello";
import { cn } from "@/lib/utils";

/**
 * Citatorio de papel: el documento con el que la escuela cita a las
 * familias, ahora en manos de ellas. Es la pieza central de la portada.
 */
export function Citatorio({ school, className, animate = true }: { school: string; className?: string; animate?: boolean }) {
  const rows: [string, string][] = [
    ["Docente", "Profra. Laura Méndez Ortiz · Matemáticas"],
    ["Estudiante", "Sofía Hernández Ruiz · 1.º A"],
    ["Fecha", "Martes 8 de diciembre"],
    ["Hora", "9:30 a 9:45"],
    ["Lugar", "Aula 12, edificio B"],
  ];
  return (
    <figure aria-label="Ejemplo de cita confirmada" className={cn("relative mx-auto w-full max-w-[30rem]", className)}>
      {/* hoja de abajo, para dar grosor al papel */}
      <div aria-hidden className="absolute inset-0 translate-x-2 translate-y-2 rounded-[6px] border border-line bg-[#eef1ed]" />
      <div className="relative rounded-[6px] border border-line bg-white px-6 pb-7 pt-6 shadow-[0_30px_60px_-30px_rgb(26_36_33/0.35)] sm:px-8">
        <div className="flex items-start justify-between gap-4 border-b-2 border-brand pb-3">
          <div>
            <p className="text-[13px] font-semibold text-muted">{school}</p>
            <p className="text-[24px] font-bold text-ink">Citatorio</p>
          </div>
          <p className="shrink-0 pt-1 text-right text-[13px] text-muted">Folio<br /><span className="whitespace-nowrap text-[15px] font-bold text-ink tabular">SC-26-K7M2QX</span></p>
        </div>
        <dl className="mt-4 space-y-3">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[6.5rem_1fr] items-end gap-3">
              <dt className="text-[14px] text-muted">{k}</dt>
              <dd className="border-b border-dotted border-[#b9c6bf] pb-0.5 text-[16px] font-semibold text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-[14px] text-muted">Preséntate cinco minutos antes con una identificación.</p>
        <Sello tone="violeta" size="lg" rotate={-9} animate={animate} detail="Dirección escolar" className="absolute -bottom-5 right-6 bg-white/40 sm:right-8">
          Confirmada
        </Sello>
      </div>
    </figure>
  );
}
