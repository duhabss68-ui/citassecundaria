import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export type BandTone = "sun" | "sky" | "rose" | "mint" | "tangerine" | "white";

/** Encabezado de sección: título claro, descripción breve y acciones. */
export function PageHeader({ title, description, actions, back, eyebrow }: {
  title: string; description?: React.ReactNode; actions?: React.ReactNode;
  back?: { href: string; label: string }; eyebrow?: string; tone?: BandTone; art?: React.ReactNode;
}) {
  return (
    <header className="mb-7 border-b border-line pb-6 sm:mb-9">
      {back && (
        <Link href={back.href} className="mb-4 inline-flex items-center gap-1 text-[15px] font-semibold text-brand hover:underline">
          <ChevronLeft className="size-4" aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 text-[15px] font-semibold text-muted">{eyebrow}</p>}
          <h1 className="text-[30px] font-bold leading-tight text-ink sm:text-[38px]">{title}</h1>
          {description && <p className="mt-2 max-w-[62ch] text-[17px] text-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
