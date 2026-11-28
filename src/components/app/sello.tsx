import { cn } from "@/lib/utils";

/**
 * Filtro SVG de tinta: irregulariza el borde del sello como un sello de
 * goma real. Se monta una sola vez en el layout raíz.
 */
export function InkFilter() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <filter id="tinta" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="ruido" />
        <feColorMatrix in="ruido" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45" result="huecos" />
        <feComposite in="SourceGraphic" in2="huecos" operator="in" result="tinta" />
        <feTurbulence type="turbulence" baseFrequency="0.035" numOctaves="1" seed="3" result="onda" />
        <feDisplacementMap in="tinta" in2="onda" scale="1.2" />
      </filter>
    </svg>
  );
}

const TONES = {
  violeta: "#5A3E9E", // tinta oficial de la escuela
  verde: "#23613C",
  rojo: "#A8342F",
  gris: "#56635D",
} as const;

/** Sello de goma de la escuela: el elemento memorable de la interfaz. */
export function Sello({ children, detail, tone = "violeta", size = "md", animate, rotate = -8, className }: {
  children: React.ReactNode; detail?: React.ReactNode; tone?: keyof typeof TONES;
  size?: "sm" | "md" | "lg"; animate?: boolean; rotate?: number; className?: string;
}) {
  return (
    <span
      className={cn("sello select-none", animate && "animate-stamp",
        size === "sm" && "text-[12px]", size === "md" && "text-[15px]", size === "lg" && "px-5 py-2 text-[24px]", className)}
      style={{ "--stamp-color": TONES[tone], "--stamp-rotate": `${rotate}deg` } as React.CSSProperties}
    >
      {children}
      {detail && <span className="mt-0.5 text-[0.62em] font-bold tracking-[0.04em]">{detail}</span>}
    </span>
  );
}
