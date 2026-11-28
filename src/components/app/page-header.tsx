import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ArtBadge } from "@/components/art/illustrations";
import { cn } from "@/lib/utils";

export type BandTone = "sun" | "sky" | "rose" | "mint" | "tangerine" | "white";
const TONES: Record<BandTone, string> = {
  sun: "bg-sun", sky: "bg-sky", rose: "bg-rose-light", mint: "bg-mint-light", tangerine: "bg-tangerine-light", white: "bg-white",
};

/**
 * Encabezado de sección. Con `tone` se dibuja como banda de color con
 * puntitos y una ilustración del tema en un círculo blanco rotado.
 */
export function PageHeader({ title, description, actions, back, eyebrow, tone, art }: {
  title: string; description?: React.ReactNode; actions?: React.ReactNode;
  back?: { href: string; label: string }; eyebrow?: string; tone?: BandTone; art?: React.ReactNode;
}) {
  const backLink = back && (
    <Link href={back.href} className="mb-3 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-white px-3 py-1 font-display text-sm font-semibold text-ink shadow-[0_3px_0_var(--ink)] hover:bg-sky-soft">
      <ChevronLeft className="size-4" aria-hidden /> {back.label}
    </Link>
  );
  if (tone) {
    return (
      <header className="mb-7 animate-fade-in sm:mb-9">
        {backLink}
        <div className={cn("band flex items-center gap-5 px-5 py-6 sm:px-8 sm:py-7", TONES[tone])}>
          <div className="min-w-0 flex-1">
            {eyebrow && <p className="chip-tilt mb-2 bg-white text-ink">{eyebrow}</p>}
            <h1 className="font-display text-[30px] font-bold leading-[1.02] text-ink text-balance sm:text-[40px]">{title}</h1>
            {description && <p className="mt-2 max-w-2xl text-[16px] font-semibold text-ink/80">{description}</p>}
            {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
          </div>
          {art && <ArtBadge className="hidden size-28 sm:grid">{art}</ArtBadge>}
        </div>
      </header>
    );
  }
  return (
    <header className="mb-6 flex flex-col gap-4 animate-fade-in sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {backLink}
        {eyebrow && <p className="chip-tilt mb-2 bg-sun text-ink">{eyebrow}</p>}
        <h1 className="font-display text-[30px] font-bold leading-tight text-ink text-balance sm:text-[36px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[16px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
