import { initials, cn } from "@/lib/utils";

const PALETTE = ["bg-sky", "bg-rose-light", "bg-mint-light", "bg-sun", "bg-tangerine-light", "bg-sky-light"];

export function Avatar({ name, src, size = 40, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const tone = PALETTE[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full border-[2.5px] border-ink font-display font-bold text-ink", !src && tone, className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover" loading="lazy" />
      ) : initials(name)}
    </span>
  );
}
