"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Home, CalendarPlus, CalendarDays, Users, GraduationCap, Megaphone, Inbox, Clock, Ban, History,
  BarChart3, ShieldCheck, Settings, FileText, BookOpen, Send, ListChecks, Contact, Menu, LogOut, UserRound, X,
} from "lucide-react";
import * as D from "@radix-ui/react-dialog";
import { NAV, type IconName } from "./nav-config";
import { NotificationBell } from "./notification-bell";
import { Avatar } from "./avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/misc";
import { ROLE_LABEL } from "@/lib/constants";
import type { AppRole } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<IconName, typeof Home> = {
  home: Home, calendarPlus: CalendarPlus, calendar: CalendarDays, users: Users, graduation: GraduationCap,
  megaphone: Megaphone, inbox: Inbox, clock: Clock, ban: Ban, history: History, chart: BarChart3,
  shield: ShieldCheck, settings: Settings, fileText: FileText, book: BookOpen, send: Send, list: ListChecks, contact: Contact,
};

interface ShellProps {
  role: AppRole;
  userId: string;
  name: string;
  avatarUrl: string | null;
  school: { name: string; shortName: string; logoUrl: string | null };
  badges: Partial<Record<"requests" | "verifications", number>>;
  unread: number;
  children: React.ReactNode;
}

function isActive(pathname: string, href: string, roots: string[]) {
  if (roots.includes(href)) return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}

export function SchoolMark({ school, compact }: { school: ShellProps["school"]; compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {school.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={school.logoUrl} alt="" className="size-11 shrink-0 rounded-2xl border-[2.5px] border-ink bg-white object-contain p-0.5" />
      ) : (
        <span className="grid size-11 shrink-0 -rotate-6 place-items-center rounded-2xl border-[2.5px] border-ink bg-sun font-display text-[17px] font-bold text-ink shadow-[0_3px_0_var(--ink)]">SC</span>
      )}
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-display text-[19px] font-bold text-ink">Severo Conecta</span>
          <span className="block truncate text-[13px] font-bold text-ink/65">{school.shortName}</span>
        </span>
      )}
    </span>
  );
}

export function AppShell({ role, userId, name, avatarUrl, school, badges, unread, children }: ShellProps) {
  const pathname = usePathname();
  const items = NAV[role];
  const roots = ["/familia", "/docente", "/admin"];
  const mobileItems = items.filter((i) => i.mobile);
  const [moreOpen, setMoreOpen] = useState(false);

  const NavLink = ({ item, onClick }: { item: (typeof items)[number]; onClick?: () => void }) => {
    const Icon = ICONS[item.icon];
    const active = isActive(pathname, item.href, roots);
    const count = item.badge ? badges[item.badge] ?? 0 : 0;
    return (
      <Link
        href={item.href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group flex items-center gap-3 rounded-full border-2 px-3.5 py-2.5 font-display text-[16px] font-semibold transition-all",
          active ? "border-ink bg-ink text-white shadow-[0_3px_0_#FFD23F]" : "border-transparent text-ink hover:border-ink hover:bg-sky-soft",
        )}
      >
        <Icon className={cn("size-5", active ? "text-sun" : "text-ink/70")} aria-hidden />
        <span className="flex-1">{item.label}</span>
        {count > 0 && <span className="rounded-full border-2 border-ink bg-rose px-2 py-0.5 text-xs font-extrabold text-white">{count}</span>}
      </Link>
    );
  };

  const userMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-0.5 hover:ring-4 hover:ring-sky-light" aria-label="Menú de usuario">
        <Avatar name={name} src={avatarUrl} size={36} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>
          <span className="block font-display text-[16px] font-semibold text-ink">{name}</span>
          <span className="block">{ROLE_LABEL[role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/perfil"><UserRound /> Mi perfil</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/privacidad"><ShieldCheck /> Aviso de privacidad</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action="/auth/salir" method="post">
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full text-[#c2255c]"><LogOut className="!text-rose" /> Cerrar sesión</button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="min-h-dvh">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:border-2 focus:border-ink focus:bg-sun focus:px-4 focus:py-2 focus:font-bold">
        Saltar al contenido
      </a>

      {/* Barra lateral (escritorio) */}
      <aside className="fixed inset-y-3 left-3 z-30 hidden w-[17rem] flex-col rounded-[28px] border-[2.5px] border-ink bg-white shadow-[0_6px_0_var(--ink)] lg:flex">
        <div className="flex h-20 items-center px-5"><Link href="/inicio" className="rounded-xl"><SchoolMark school={school} /></Link></div>
        <nav aria-label="Principal" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
          {items.map((i) => <NavLink key={i.href} item={i} />)}
        </nav>
        <div className="m-3 rounded-[20px] border-2 border-ink bg-sun-soft p-3">
          <div className="flex items-center gap-3">
            <Avatar name={name} src={avatarUrl} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[15px] font-semibold text-ink">{name}</p>
              <p className="text-xs font-bold text-ink/65">{ROLE_LABEL[role]}</p>
            </div>
            <form action="/auth/salir" method="post">
              <button className="grid size-9 place-items-center rounded-full border-2 border-ink bg-white text-ink hover:bg-rose-soft" aria-label="Cerrar sesión" title="Cerrar sesión">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[18.5rem]">
      {/* Barra superior */}
      <header className="sticky top-0 z-20 border-b-[2.5px] border-ink bg-white/95 backdrop-blur-md lg:mx-3 lg:mt-3 lg:rounded-[24px] lg:border-[2.5px] lg:shadow-[0_4px_0_var(--ink)]">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/inicio" className="rounded-xl lg:hidden"><SchoolMark school={school} /></Link>
          <p className="hidden truncate font-display text-[16px] font-semibold text-ink lg:block">{school.name}</p>
          <div className="flex items-center gap-1.5">
            <NotificationBell key={unread} userId={userId} initialUnread={unread} />
            {userMenu}
          </div>
        </div>
      </header>

      <main id="contenido" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:pb-12">
        {children}
      </main>
      </div>

      {/* Navegación inferior (móvil) */}
      <nav aria-label="Principal móvil" className="fixed inset-x-0 bottom-0 z-30 border-t-[2.5px] border-ink bg-white pb-safe lg:hidden">
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${mobileItems.length + 1}, minmax(0, 1fr))` }}>
          {mobileItems.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActive(pathname, item.href, roots);
            const count = item.badge ? badges[item.badge] ?? 0 : 0;
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined}
                  className={cn("relative flex flex-col items-center gap-1 px-1 pb-1.5 pt-2 font-display text-[12px] font-semibold", active ? "text-ink" : "text-ink/60")}>
                  <span className={cn("grid h-9 w-14 place-items-center rounded-full border-2 transition-colors", active ? "border-ink bg-sun shadow-[0_2px_0_var(--ink)]" : "border-transparent")}>
                    <Icon className="size-[22px]" aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{item.label}</span>
                  {count > 0 && <span className="absolute right-[14%] top-1 min-w-5 rounded-full border-2 border-ink bg-rose px-1 text-center text-[10px] font-extrabold leading-4 text-white">{count}</span>}
                </Link>
              </li>
            );
          })}
          <li>
            <D.Root open={moreOpen} onOpenChange={setMoreOpen}>
              <D.Trigger className="flex w-full flex-col items-center gap-1 px-1 pb-1.5 pt-2 font-display text-[12px] font-semibold text-ink/60">
                <span className="grid h-9 w-14 place-items-center rounded-full border-2 border-transparent"><Menu className="size-[22px]" aria-hidden /></span>
                Más
              </D.Trigger>
              <D.Portal>
                <D.Overlay className="fixed inset-0 z-40 bg-[#1b2a4a]/45 data-[state=open]:animate-fade-in" />
                <D.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[30px] border-[3px] border-b-0 border-ink bg-white p-4 pb-safe data-[state=open]:animate-fade-in">
                  <div className="mb-2 flex items-center justify-between px-2">
                    <D.Title className="font-display text-[20px] font-semibold text-ink">Menú</D.Title>
                    <D.Close className="grid size-10 place-items-center rounded-full border-2 border-ink bg-white shadow-[0_3px_0_var(--ink)]" aria-label="Cerrar"><X className="size-5" /></D.Close>
                  </div>
                  <D.Description className="sr-only">Todas las secciones disponibles</D.Description>
                  <nav className="space-y-1">
                    {items.map((i) => <NavLink key={i.href} item={i} onClick={() => setMoreOpen(false)} />)}
                    <Link href="/perfil" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-full border-2 border-transparent px-3.5 py-2.5 font-display text-[16px] font-semibold text-ink hover:border-ink hover:bg-sky-soft">
                      <UserRound className="size-5 text-ink/70" /> Mi perfil
                    </Link>
                  </nav>
                </D.Content>
              </D.Portal>
            </D.Root>
          </li>
        </ul>
      </nav>
    </div>
  );
}
