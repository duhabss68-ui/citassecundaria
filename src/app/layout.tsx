import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import { getSchool } from "@/lib/auth";
import { ServiceWorkerRegister } from "@/components/app/sw-register";
import { InkFilter } from "@/components/app/sello";

export const metadata: Metadata = {
  title: { default: "Severo Conecta", template: "%s · Severo Conecta" },
  description: "Agenda citas con los docentes de la Escuela Secundaria Francisco Severo Maldonado de forma sencilla y segura.",
  applicationName: "Severo Conecta",
  appleWebApp: { capable: true, title: "Severo Conecta", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#1E4D3E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const HEX = /^#[0-9a-f]{6}$/i;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const school = await getSchool().catch(() => null);
  const brand = school && HEX.test(school.primary_color) ? school.primary_color : "#1E4D3E";
  const accent = school && HEX.test(school.accent_color) ? school.accent_color : "#5A3E9E";

  return (
    <html lang="es-MX" style={{ "--brand": brand, "--accent": accent } as React.CSSProperties}>
      <body className="min-h-dvh font-sans">
        <InkFilter />
        {children}
        <Toaster position="top-center" closeButton toastOptions={{ className: "!rounded-xl !border !border-[#d5ddd8] !font-sans !text-[15px] !text-[#1a2421]" }} />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
