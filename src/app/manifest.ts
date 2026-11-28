import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Severo Conecta",
    short_name: "Severo Conecta",
    description: "Citas entre familias y docentes de la Escuela Secundaria Francisco Severo Maldonado.",
    start_url: "/inicio?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F3F5F8",
    theme_color: "#1F3B73",
    lang: "es-MX",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Agendar cita", url: "/familia/agendar", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Mis citas", url: "/inicio", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
