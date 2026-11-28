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

export function SchoolMark({ school, compact, onDark }: { school: ShellProps["school"]; compact?: boolean; onDark?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {school.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={school.logoUrl} alt="" className="size-10 shrink-0 rounded-lg bg-white object-contain p-0.5" />
      ) : (
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg text-[15px] font-bold", onDark ? "bg-white text-brand" : "bg-brand text-white")}>SC</span>
      )}
      {!compact && (
        <span className={cn("min-w-0 leading-tight", onDark ? "text-white" : "text-ink")}>
          <span className="block truncate text-[18px] font-bold text-current">Severo Conecta</span>
          <span className="block truncate text-[13px] text-current opacity-70">{school.shortName}</span>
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

  const NavLink = ({ item, onClick, onDark }: { item: (typeof items)[number]; onClick?: () => void; onDark?: boolean }) => {
    const Icon = ICONS[item.icon];
    const active = isActive(pathname, item.href, roots);
    const count = item.badge ? badges[item.badge] ?? 0 : 0;
    return (
      <Link
        href={item.href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
"group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[16px] font-semibold transition-colors",
          onDark ? (active ? "bg-white text-brand" : "text-white/85 hover:bg-white/10 hover:text-white")
                 : (active ? "bg-brand-50 text-brand-800" : "text-ink hover:bg-brand-50"),
        )}
      >
        <Icon className={cn("size-5", onDark ? (active ? "text-brand" : "text-white/70") : (active ? "text-brand" : "text-muted"))} aria-hidden />
        <span className="flex-1">{item.label}</span>
        {count > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-white">{count}</span>}
      </Link>
    );
  };

  const userMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-0.5 hover:ring-4 hover:ring-brand-100" aria-label="Menú de usuario">
        <Avatar name={name} src={avatarUrl} size={36} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>
          <span className="block text-[16px] font-bold text-ink">{name}</span>
          <span className="block">{ROLE_LABEL[role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/perfil"><UserRound /> Mi perfil</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/privacidad"><ShieldCheck /> Aviso de privacidad</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action="/auth/salir" method="post">
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full text-rose"><LogOut className="!text-rose" /> Cerrar sesión</button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="min-h-dvh">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-bold focus:shadow-lg">
        Saltar al contenido
      </a>

      {/* Barra lateral (escritorio) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[17rem] flex-col bg-brand text-white lg:flex">
        <div className="flex h-20 items-center px-5"><Link href="/inicio" className="rounded-lg"><SchoolMark school={school} onDark /></Link></div>
        <nav aria-label="Principal" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {items.map((i) => <NavLink key={i.href} item={i} onDark />)}
        </nav>
        <div className="m-3 rounded-lg bg-white/8 p-3">
          <div className="flex items-center gap-3">
            <Avatar name={name} src={avatarUrl} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold text-white">{name}</p>
              <p className="text-xs text-white/70">{ROLE_LABEL[role]}</p>
            </div>
            <form action="/auth/salir" method="post">
              <button className="grid size-9 place-items-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white" aria-label="Cerrar sesión" title="Cerrar sesión">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[17rem]">
      {/* Barra superior */}
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/inicio" className="rounded-xl lg:hidden"><SchoolMark school={school} /></Link>
          <p className="hidden truncate text-[15px] text-muted lg:block">{school.name}</p>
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
      <nav aria-label="Principal móvil" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-safe lg:hidden">
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${mobileItems.length + 1}, minmax(0, 1fr))` }}>
          {mobileItems.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActive(pathname, item.href, roots);
            const count = item.badge ? badges[item.badge] ?? 0 : 0;
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined}
                  className={cn("relative flex flex-col items-center gap-1 px-1 pb-1.5 pt-2 text-[12px] font-semibold", active ? "text-brand" : "text-muted")}>
                  <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors", active ? "bg-brand-100" : "")}>
                    <Icon className="size-[22px]" aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{item.label}</span>
                  {count > 0 && <span className="absolute right-[16%] top-1 min-w-5 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-[18px] text-white">{count}</span>}
                </Link>
              </li>
            );
          })}
          <li>
            <D.Root open={moreOpen} onOpenChange={setMoreOpen}>
              <D.Trigger className="flex w-full flex-col items-center gap-1 px-1 pb-1.5 pt-2 text-[12px] font-semibold text-muted">
                <span className="grid h-8 w-14 place-items-center rounded-full"><Menu className="size-[22px]" aria-hidden /></span>
                Más
              </D.Trigger>
              <D.Portal>
                <D.Overlay className="fixed inset-0 z-40 bg-[#1a2421]/40 data-[state=open]:animate-fade-in" />
                <D.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-safe data-[state=open]:animate-fade-in">
                  <div className="mb-2 flex items-center justify-between px-2">
                    <D.Title className="text-[19px] font-bold text-ink">Menú</D.Title>
                    <D.Close className="grid size-10 place-items-center rounded-lg text-muted hover:bg-brand-50" aria-label="Cerrar"><X className="size-5" /></D.Close>
                  </div>
                  <D.Description className="sr-only">Todas las secciones disponibles</D.Description>
                  <nav className="space-y-1">
                    {items.map((i) => <NavLink key={i.href} item={i} onClick={() => setMoreOpen(false)} />)}
                    <Link href="/perfil" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[16px] font-semibold text-ink hover:bg-brand-50">
                      <UserRound className="size-5 text-muted" /> Mi perfil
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
