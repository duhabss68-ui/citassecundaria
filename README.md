# Severo Conecta

Plataforma web (PWA) para que madres, padres y tutores de la **Escuela Secundaria Francisco Severo Maldonado** agenden reuniones presenciales con los docentes, respetando sus horarios, la disponibilidad que cada docente autoriza y el calendario escolar.

> Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, RLS, Realtime, Storage) · Recharts · FullCalendar · PWA

---

## Qué incluye

| Perfil | Funciones |
|---|---|
| **Familias** | Registro con aviso de privacidad · vinculación de hijos con código institucional, sin CURP (validada por la dirección) · directorio filtrado de docentes · asistente de 5 pasos con disponibilidad en tiempo real · comprobante PDF con folio y QR · archivo .ics para el calendario · cancelar / solicitar otro horario · historial y acuerdos compartidos · notificaciones |
| **Docentes** | Agenda del día · solicitudes con respuesta rápida · agenda día/semana/mes/lista (FullCalendar) · **editor de horario semanal**: jornada, clases, horas administrativas, detección automática de horas libres y habilitación expresa de horarios de atención · importación desde Excel · horario original en PDF/imagen · duración de cita (10/15/20/30 min) · bloqueos temporales · invitar a una familia · asistencia · acuerdos, compromisos y observaciones privadas · exportación a Excel |
| **Dirección** | Panel con KPI y gráficas (participación mensual, motivos, participación por grupo, estudiantes sin reuniones) · verificación de vínculos y cuentas · alta de docentes con enlace de activación · estudiantes (alta, importación, códigos) · grados, grupos y asignaturas · calendario escolar · políticas de atención · ciclos escolares (con copia de estructura) · avisos · supervisión y cancelación de citas · reportes Excel/PDF · cartel QR · marca institucional (logo y colores) · bitácora |

**Núcleo:** un motor de disponibilidad en PostgreSQL que distingue horas frente a grupo, administrativas, libres, de atención autorizada, bloqueadas y reservadas. Impide agendar en clases, fuera de jornada, en días inhábiles, en bloqueos o en horarios ya ocupados, y garantiza **cero dobles reservaciones** incluso con solicitudes simultáneas (bloqueo por docente + restricción de exclusión `EXCLUDE USING gist`).

## Inicio rápido (desarrollo local)

Requisitos: Node.js ≥ 20.9, Docker y [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
npm install
```

```bash
supabase start
```

`supabase start` aplica las migraciones de `supabase/migrations`, carga `supabase/seed.sql` (escuela, ciclo, grados, asignaturas y calendario de referencia) y muestra las claves locales. Copia la plantilla de variables y llénala con esos valores:

```bash
cp .env.example .env.local
```

```bash
npm run seed:demo
```

```bash
npm run dev
```

Abre http://localhost:3000. Con `NEXT_PUBLIC_DEMO_MODE=true`, la pantalla de acceso muestra botones para entrar como Familia, Docente o Dirección (contraseña de todas las cuentas demo: `Demo2026!`). Los correos locales se ven en Inbucket: http://localhost:54324.

Para un entorno real (sin datos demo), crea la primera cuenta de Dirección:

```bash
npm run create:admin -- --email directora@escuela.edu.mx --name "Nombre Completo"
```

## Scripts

| Comando | Descripción |
|---|---|
| `npm run dev` / `build` / `start` | Desarrollo, compilación y servidor de producción |
| `npm run typecheck` · `lint` | Verificación de tipos y ESLint |
| `npm test` | Pruebas unitarias (motor de horas libres, fechas, errores, .ics) |
| `npm run test:db` | Migraciones + batería de pruebas SQL (RLS, motor, concurrencia) sobre un PostgreSQL desechable |
| `npm run seed:demo` (`-- --reset`) | Crea / elimina los datos ficticios de demostración |
| `npm run create:admin` | Crea o promueve la primera cuenta de Dirección |
| `npm run icons` | Regenera los íconos PNG de la PWA desde `public/icons/icon.svg` |

## Variables de entorno

Ver [`.env.example`](.env.example). Las imprescindibles son `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (sólo servidor), `NEXT_PUBLIC_SITE_URL` y `CRON_SECRET`. El correo usa Resend (`RESEND_API_KEY`, `EMAIL_FROM`); si no se configura, las notificaciones internas siguen funcionando y los correos se registran como “omitidos”. WhatsApp está preparado pero desactivado (`WHATSAPP_*`).

## Estructura

```
supabase/
  migrations/        Esquema, motor de reservas, notificaciones, RLS, storage y pg_cron
  seed.sql           Datos institucionales iniciales (idempotente)
  templates/         Correos de Auth en español (flujo token_hash)
  tests/             Pruebas SQL y de concurrencia
src/
  app/(auth)/        Ingresar, registro, recuperación de contraseña
  app/(app)/familia  Módulo de familias (asistente de citas, hijos, citas)
  app/(app)/docente  Módulo docente (horario, agenda, solicitudes, bloqueos…)
  app/(app)/admin    Panel de dirección
  app/api/           Comprobante PDF, reportes Excel/PDF, plantillas, cron
  components/        Sistema de diseño (ui/) y componentes de la app
  lib/               Supabase, autenticación, motor de horario (TS), notificaciones, PDF/Excel
scripts/             Semilla demo, alta de administrador, íconos, pruebas de BD
docs/                Arquitectura, despliegue, seguridad y guía de uso
```

## Documentación

- [Arquitectura, modelo de datos y permisos](docs/ARQUITECTURA.md)
- [Guía de despliegue (Supabase + Vercel)](docs/DESPLIEGUE.md)
- [Seguridad, privacidad y conservación de datos](docs/SEGURIDAD.md)
- [Guía de uso por perfil](docs/GUIA-DE-USO.md)
