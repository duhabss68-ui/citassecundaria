/**
 * Ilustraciones hechas a mano (SVG) · estilo «Interfaz brillante»
 * Formas simples, contorno azul marino, rellenos planos de la paleta y
 * un brillo blanco curvo. Todas son decorativas (aria-hidden) salvo que
 * se indique un título.
 */
import { cn } from "@/lib/utils";

const INK = "#1B2A4A";
type ArtProps = { className?: string; title?: string };

function Svg({ className, title, viewBox, children }: ArtProps & { viewBox: string; children: React.ReactNode }) {
  return (
    <svg viewBox={viewBox} className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} fill="none"
      strokeLinecap="round" strokeLinejoin="round">
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/* ── Mascota guía: Conecti ──────────────────────────────────────────
   Un globo de diálogo cian con una chispa amarilla de copete.
   Tres caras: feliz (instrucciones), wow (logros/avisos), ups (errores). */
export type Mood = "feliz" | "wow" | "ups";

export function Conecti({ mood = "feliz", className, title = "Conecti" }: ArtProps & { mood?: Mood }) {
  return (
    <Svg viewBox="0 0 160 160" className={className} title={title}>
      {/* chispa / copete */}
      <path d="M86 6 70 34h14l-10 22 30-32H88l10-18Z" fill="#FFD23F" stroke={INK} strokeWidth="4" />
      {/* cuerpo: globo de diálogo */}
      <path d="M80 40c-36 0-62 22-62 50 0 17 9 31 24 40l-6 20 24-13c6 2 13 3 20 3 36 0 62-22 62-50S116 40 80 40Z"
        fill="#1FB2EE" stroke={INK} strokeWidth="4.5" />
      {/* brillo */}
      <path d="M34 78c4-12 16-21 30-24" stroke="#fff" strokeWidth="6" opacity=".75" />
      {/* cachetes */}
      <ellipse cx="50" cy="104" rx="9" ry="6" fill="#FFB3C8" />
      <ellipse cx="112" cy="104" rx="9" ry="6" fill="#FFB3C8" />
      {/* ojos */}
      {mood === "ups" ? (
        <>
          <path d="M54 84l12 6M54 96l12-6" stroke={INK} strokeWidth="5" />
          <path d="M106 84l-12 6M106 96l-12-6" stroke={INK} strokeWidth="5" />
        </>
      ) : (
        <>
          <ellipse cx="62" cy="88" rx="8" ry={mood === "wow" ? 11 : 9} fill={INK} />
          <ellipse cx="98" cy="88" rx="8" ry={mood === "wow" ? 11 : 9} fill={INK} />
          <circle cx="65" cy="84" r="3" fill="#fff" />
          <circle cx="101" cy="84" r="3" fill="#fff" />
        </>
      )}
      {/* boca */}
      {mood === "feliz" && <path d="M66 108c8 9 20 9 28 0" stroke={INK} strokeWidth="5" />}
      {mood === "wow" && <ellipse cx="80" cy="112" rx="8" ry="10" fill={INK} />}
      {mood === "ups" && <path d="M66 116c8-7 20-7 28 0" stroke={INK} strokeWidth="5" />}
    </Svg>
  );
}

/** Globo de diálogo de la mascota. */
export function Speech({ children, className, side = "left" }: { children: React.ReactNode; className?: string; side?: "left" | "top" }) {
  return (
    <div className={cn("relative rounded-[18px] border-[2.5px] border-ink bg-white px-4 py-3 font-display text-[16px] font-medium leading-snug text-ink shadow-[0_4px_0_var(--ink)]", className)}>
      {children}
      <span aria-hidden className={cn("absolute size-4 rotate-45 border-ink bg-white",
        side === "left" ? "-left-[9px] top-6 border-b-[2.5px] border-l-[2.5px]" : "-bottom-[9px] left-8 border-b-[2.5px] border-r-[2.5px]")} />
    </div>
  );
}

/** Mascota + globo, listo para estados vacíos, avisos y retroalimentación. */
export function MascotSays({ mood = "feliz", children, className }: { mood?: Mood; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <Conecti mood={mood} className="size-20 shrink-0 animate-float" />
      <Speech className="mt-2 flex-1">{children}</Speech>
    </div>
  );
}

/* ── Objetos ───────────────────────────────────────────────────────── */
export function CalendarArt({ className, day = "15" }: ArtProps & { day?: string }) {
  return (
    <Svg viewBox="0 0 120 120" className={className}>
      <rect x="14" y="22" width="92" height="86" rx="14" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M14 36a14 14 0 0 1 14-14h64a14 14 0 0 1 14 14v12H14Z" fill="#F04E7E" stroke={INK} strokeWidth="4" />
      <rect x="34" y="10" width="10" height="24" rx="5" fill="#FFD23F" stroke={INK} strokeWidth="4" />
      <rect x="76" y="10" width="10" height="24" rx="5" fill="#FFD23F" stroke={INK} strokeWidth="4" />
      <text x="60" y="92" textAnchor="middle" fontFamily="Fredoka Variable, Trebuchet MS, sans-serif" fontWeight="700" fontSize="36" fill={INK}>{day}</text>
      <path d="M26 58h8M26 70h6" stroke="#D9E6F2" strokeWidth="4" />
    </Svg>
  );
}

export function ClockArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 120 120" className={className}>
      <path d="M22 30 12 20M98 30l10-10" stroke={INK} strokeWidth="5" />
      <circle cx="30" cy="22" r="11" fill="#FF8A3D" stroke={INK} strokeWidth="4" />
      <circle cx="90" cy="22" r="11" fill="#FF8A3D" stroke={INK} strokeWidth="4" />
      <circle cx="60" cy="66" r="42" fill="#FFD23F" stroke={INK} strokeWidth="4.5" />
      <circle cx="60" cy="66" r="31" fill="#fff" stroke={INK} strokeWidth="3.5" />
      <path d="M60 66V46M60 66l14 8" stroke={INK} strokeWidth="5" />
      <circle cx="60" cy="66" r="4" fill={INK} />
      <path d="M32 104l-6 10M88 104l6 10" stroke={INK} strokeWidth="5" />
      <path d="M36 48c4-6 10-10 16-12" stroke="#fff" strokeWidth="5" opacity=".8" />
    </Svg>
  );
}

export function SchoolArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 200 150" className={className}>
      <path d="M100 8v26" stroke={INK} strokeWidth="4" />
      <path d="M100 10h26l-6 7 6 7h-26" fill="#22C29A" stroke={INK} strokeWidth="3.5" />
      <path d="M58 60 100 30l42 30" fill="#F04E7E" stroke={INK} strokeWidth="4" />
      <rect x="62" y="58" width="76" height="80" fill="#FFD23F" stroke={INK} strokeWidth="4" />
      <rect x="14" y="78" width="52" height="60" fill="#8FDCFB" stroke={INK} strokeWidth="4" />
      <rect x="134" y="78" width="52" height="60" fill="#8FDCFB" stroke={INK} strokeWidth="4" />
      <circle cx="100" cy="78" r="11" fill="#fff" stroke={INK} strokeWidth="3.5" />
      <path d="M100 72v6l4 3" stroke={INK} strokeWidth="3" />
      <path d="M88 138v-30a12 12 0 0 1 24 0v30" fill="#fff" stroke={INK} strokeWidth="4" />
      {[24, 46, 144, 166].map((x) => <rect key={x} x={x} y="92" width="12" height="14" rx="2" fill="#fff" stroke={INK} strokeWidth="3" />)}
      {[24, 46, 144, 166].map((x) => <rect key={`b${x}`} x={x} y="114" width="12" height="14" rx="2" fill="#fff" stroke={INK} strokeWidth="3" />)}
      <path d="M6 138h188" stroke={INK} strokeWidth="5" />
    </Svg>
  );
}

export function MegaphoneArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 120 120" className={className}>
      <path d="M18 52h18l46-26v68L36 68H18a8 8 0 0 1-8-8v0a8 8 0 0 1 8-8Z" fill="#FF8A3D" stroke={INK} strokeWidth="4.5" />
      <path d="M30 68l8 30h14l-6-28" fill="#fff" stroke={INK} strokeWidth="4" />
      <rect x="80" y="22" width="12" height="76" rx="6" fill="#FFD23F" stroke={INK} strokeWidth="4" />
      <path d="M102 44l12-8M104 60h12M102 76l12 8" stroke={INK} strokeWidth="5" />
    </Svg>
  );
}

export function BellArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 120 120" className={className}>
      <path d="M60 14v8" stroke={INK} strokeWidth="5" />
      <path d="M28 84c6-6 6-16 6-30a26 26 0 0 1 52 0c0 14 0 24 6 30Z" fill="#FFD23F" stroke={INK} strokeWidth="4.5" />
      <rect x="20" y="82" width="80" height="12" rx="6" fill="#FF8A3D" stroke={INK} strokeWidth="4" />
      <circle cx="60" cy="104" r="9" fill="#F04E7E" stroke={INK} strokeWidth="4" />
      <path d="M44 46c2-8 8-13 14-15" stroke="#fff" strokeWidth="5" opacity=".8" />
    </Svg>
  );
}

export function KeyArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 120 120" className={className}>
      <circle cx="38" cy="60" r="24" fill="#FFD23F" stroke={INK} strokeWidth="4.5" />
      <circle cx="34" cy="60" r="8" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M60 52h48v16H96v12H84V68H60Z" fill="#FFD23F" stroke={INK} strokeWidth="4.5" />
      <path d="M24 48c3-5 8-8 13-9" stroke="#fff" strokeWidth="5" opacity=".8" />
    </Svg>
  );
}

export function ShieldArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 120 120" className={className}>
      <path d="M60 10 98 24v30c0 28-17 46-38 56C39 100 22 82 22 54V24Z" fill="#22C29A" stroke={INK} strokeWidth="4.5" />
      <path d="M42 60l12 12 24-26" stroke="#fff" strokeWidth="8" />
      <path d="M36 32c6-4 12-6 18-7" stroke="#fff" strokeWidth="5" opacity=".8" />
    </Svg>
  );
}

export function NotebookArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 120 120" className={className}>
      <rect x="22" y="14" width="72" height="92" rx="10" fill="#fff" stroke={INK} strokeWidth="4.5" />
      <path d="M22 24a10 10 0 0 1 10-10h10v92H32a10 10 0 0 1-10-10Z" fill="#F04E7E" stroke={INK} strokeWidth="4.5" />
      <path d="M54 38h28M54 52h28M54 66h20" stroke="#8FDCFB" strokeWidth="5" />
      <path d="M86 70 106 50l8 8-20 20-12 4Z" fill="#FFD23F" stroke={INK} strokeWidth="4" />
    </Svg>
  );
}

export function FamilyArt({ className }: ArtProps) {
  return (
    <Svg viewBox="0 0 160 120" className={className}>
      <circle cx="48" cy="34" r="16" fill="#FFC09A" stroke={INK} strokeWidth="4" />
      <path d="M32 30c2-12 26-14 32 0" fill={INK} />
      <path d="M22 110V82a26 26 0 0 1 52 0v28" fill="#1FB2EE" stroke={INK} strokeWidth="4" />
      <circle cx="112" cy="34" r="16" fill="#FFC09A" stroke={INK} strokeWidth="4" />
      <path d="M95 36c0-16 34-16 34 0l4 10c-6-4-10-12-12-18-6 6-16 8-26 8Z" fill="#7A4A2A" stroke={INK} strokeWidth="3" />
      <path d="M86 110V82a26 26 0 0 1 52 0v28" fill="#F04E7E" stroke={INK} strokeWidth="4" />
      <circle cx="80" cy="66" r="12" fill="#FFC09A" stroke={INK} strokeWidth="4" />
      <path d="M62 110V96a18 18 0 0 1 36 0v14" fill="#FFD23F" stroke={INK} strokeWidth="4" />
      <path d="M8 110h144" stroke={INK} strokeWidth="5" />
    </Svg>
  );
}

/* ── Stickers decorativos ──────────────────────────────────────────── */
export function Bolt({ className, color = "#F04E7E" }: ArtProps & { color?: string }) {
  return (
    <Svg viewBox="0 0 40 48" className={className}>
      <path d="M24 2 6 28h12l-4 18 20-28H22Z" fill={color} stroke={INK} strokeWidth="3.5" />
    </Svg>
  );
}

export function Sparkle({ className, color = "#1FB2EE" }: ArtProps & { color?: string }) {
  return (
    <Svg viewBox="0 0 40 40" className={className}>
      <path d="M20 3c2 9 8 15 17 17-9 2-15 8-17 17-2-9-8-15-17-17 9-2 15-8 17-17Z" fill={color} stroke={INK} strokeWidth="3" />
    </Svg>
  );
}

export function Star({ className, color = "#FFD23F" }: ArtProps & { color?: string }) {
  return (
    <Svg viewBox="0 0 40 40" className={className}>
      <path d="m20 4 4.6 10 10.9 1.2-8.1 7.4 2.3 10.8L20 28l-9.7 5.4 2.3-10.8-8.1-7.4L15.4 14Z" fill={color} stroke={INK} strokeWidth="3" />
    </Svg>
  );
}

/** Círculo blanco rotado con una ilustración (para bandas de encabezado). */
export function ArtBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("grid shrink-0 -rotate-6 place-items-center rounded-full border-[3px] border-ink bg-white shadow-[0_5px_0_var(--ink)]", className)}>
      {children}
    </span>
  );
}
