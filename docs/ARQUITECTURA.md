# Arquitectura

## Visión general

```mermaid
flowchart LR
  subgraph Cliente["Navegador / PWA"]
    UI[React 19 · Server & Client Components]
    SW[Service Worker]
  end
  subgraph Vercel["Next.js 16 (Vercel)"]
    PX[proxy.ts · refresco de sesión y protección de rutas]
    RSC[Server Components · lectura con RLS]
    SA[Server Actions · validación Zod]
    API[Rutas API · PDF, Excel, QR, cron]
    DISP[Despachador de notificaciones]
  end
  subgraph Supabase
    AUTH[Auth]
    PG[(PostgreSQL · RLS · motor de reservas)]
    RT[Realtime]
    ST[Storage]
  end
  UI --> PX --> RSC --> PG
  UI --> SA --> PG
  SA -.after().-> DISP --> Resend[(Correo)]
  DISP -.-> WA[(WhatsApp Cloud API · opcional)]
  UI <-- postgres_changes / broadcast --> RT
  API --> PG
  CRON[Vercel Cron / pg_cron] --> API
  PG -- pg_cron --> PG
```

**Principios**

1. **La base de datos es la fuente de verdad y la última línea de defensa.** Toda regla de negocio crítica (disponibilidad, permisos, límites anti-abuso, historial, notificaciones) vive en PostgreSQL. La interfaz y las Server Actions validan antes para dar buena experiencia, pero nunca son la única barrera.
2. **Mínimo privilegio.** Los clientes usan la clave pública + JWT del usuario; RLS filtra cada fila. La clave `service_role` sólo se usa en el servidor para tareas que lo requieren (alta de personal, cron, despacho de correos).
3. **Las citas no se escriben directamente.** No hay `INSERT/UPDATE/DELETE` sobre `appointments` para usuarios: sólo RPC `SECURITY DEFINER` que validan todo.
4. **Multi-escuela desde el inicio.** Cada tabla de dominio tiene `school_id`; la marca, políticas y calendario son por escuela.

## Modelo de datos

```mermaid
erDiagram
  schools ||--|| school_policies : "políticas"
  schools ||--o{ school_cycles : ""
  schools ||--o{ profiles : ""
  profiles ||--|| profile_private : "contacto"
  profiles ||--o| teachers : ""
  school_cycles ||--o{ groups : ""
  grades ||--o{ groups : ""
  students ||--o{ student_enrollments : "por ciclo"
  groups ||--o{ student_enrollments : ""
  students ||--|| student_link_codes : "código"
  profiles ||--o{ guardian_students : "tutor"
  students ||--o{ guardian_students : ""
  teachers ||--o{ teacher_assignments : ""
  subjects ||--o{ teacher_assignments : ""
  groups ||--o{ teacher_assignments : ""
  teachers ||--o{ teacher_workdays : "jornada"
  teachers ||--o{ teacher_schedule_blocks : "clase / admin"
  teachers ||--o{ office_hours : "atención autorizada"
  teachers ||--o{ teacher_blackouts : "bloqueos"
  schools ||--o{ school_calendar_events : "festivos / suspensiones"
  appointments }o--|| teachers : ""
  appointments }o--|| profiles : "familia"
  appointments }o--|| students : ""
  appointments ||--o{ appointment_events : "historial"
  appointments ||--o{ appointment_notes : "acuerdos"
  profiles ||--o{ notifications : ""
  notifications ||--o{ notification_deliveries : "correo / WhatsApp"
  schools ||--o{ announcements : ""
  schools ||--o{ audit_log : ""
```

Puntos de diseño relevantes:

- **`profiles` vs `profile_private`**: el nombre es visible dentro de la institución (directorio); correo, teléfono y preferencias de notificación están en una tabla aparte con políticas más estrictas (sólo el titular, la dirección y el docente con quien hay una cita).
- **`student_enrollments`** separa al estudiante de su grupo por ciclo, de modo que el historial de citas de ciclos anteriores se conserva y se consulta por ciclo.
- **`student_link_codes`** guarda el código institucional de 8 caracteres (alfabeto sin 0/O/1/I) que sólo ve la dirección.
- **`appointments.group_id`** es una “fotografía” del grupo al agendar, para que las estadísticas históricas no cambien cuando el estudiante avanza de grado.
- **`awaiting_role`** indica quién debe responder (docente o familia), lo que permite un único flujo para solicitudes, invitaciones y reprogramaciones.

## Motor de disponibilidad y reservaciones

```
jornada laboral (teacher_workdays)
 ├─ bloques ocupados (teacher_schedule_blocks: clase | administrativa)
 ├─ horas libres = jornada − bloques                 ← calculado automáticamente
 │    └─ horarios de atención (office_hours) ⊆ horas libres   ← autorizados por el docente
 └─ restricciones por fecha: calendario escolar · bloqueos · citas activas
```

- **Una hora libre nunca se ofrece sola**: sólo los `office_hours` que el docente habilita generan espacios. Un trigger impide crear horarios de atención fuera de la jornada o sobre clases; si después se registra una clase encima, el horario de atención se desactiva automáticamente.
- **`app.slot_conflict(docente, inicio, fin)`** es la única fuente de verdad: devuelve el motivo por el que un intervalo no es reservable (`class_time`, `outside_workday`, `school_closed`, `blocked`, `taken`, `outside_cycle`…). Lo usan el listado de espacios, la reservación, la invitación y la reprogramación.
- **`app.compute_slots`** genera los espacios de cada horario de atención según la duración configurada por el docente (10/15/20/30 min), aplica la anticipación mínima y la ventana máxima de la política escolar y filtra con `slot_conflict`.
- **Concurrencia**: `request_appointment` toma un *advisory lock* por docente, revalida el espacio contra el motor y, como garantía física, la tabla tiene restricciones `EXCLUDE USING gist` que impiden dos citas activas empalmadas del mismo docente o de la misma familia. La prueba `supabase/tests/concurrency.sh` lanza dos reservaciones simultáneas del mismo espacio y verifica que sólo una prospere.
- **Tiempo real**: un trigger difunde `availability_changed` en el canal `availability:<docente>` (sin datos personales). El asistente de citas vuelve a consultar al recibirlo, al recuperar el foco y cada 45 s; si el espacio elegido desaparece, lo avisa antes de confirmar.
- **Zona horaria**: todo se calcula en la zona de la escuela (`America/Mexico_City`) en la base de datos y en la interfaz, independientemente de la zona del dispositivo.

### Estados de una cita

```mermaid
stateDiagram-v2
  [*] --> pending: familia solicita / docente invita
  pending --> confirmed: la parte esperada acepta
  pending --> rejected: docente rechaza (con motivo)
  pending --> cancelled: cancelación o expiración
  pending --> rescheduled: cambio de horario
  confirmed --> rescheduled: cualquiera de las partes propone otro horario
  rescheduled --> confirmed: la otra parte acepta
  rescheduled --> cancelled
  confirmed --> cancelled
  confirmed --> attended: docente registra asistencia
  confirmed --> no_show: docente registra inasistencia
  attended --> no_show: corrección (≤ 7 días)
  no_show --> attended: corrección (≤ 7 días)
```

Cada transición queda registrada automáticamente en `appointment_events` (quién, cuándo, de qué estado a cuál, horario anterior y nuevo, mensaje) mediante un trigger, y genera las notificaciones correspondientes.

## Permisos por perfil

| Recurso | Familia | Docente | Dirección |
|---|---|---|---|
| Sus datos de perfil y contacto | Leer / editar | Leer / editar | Leer / editar |
| Contacto de otras personas | — | Familias con las que tiene citas | Toda la escuela |
| Estudiantes | Sólo sus hijos con vínculo **aprobado** | Estudiantes de sus grupos | Todos (CRUD) |
| Códigos de vinculación | — | — | Todos |
| Directorio de docentes | Sólo docentes de sus hijos (RPC) | Personal de la escuela | Todo |
| Horario laboral (jornada, clases) | **Nunca** | El propio | Todos (lectura) |
| Espacios disponibles | Sólo de docentes de sus hijos (RPC) | Los propios | Todos |
| Citas | Las propias | Las propias | Todas (lectura, cancelación) |
| Acuerdos y compromisos | Sólo los compartidos | Los propios | Todos excepto observaciones privadas |
| Observaciones privadas | — | Las propias | **No** |
| Calendario escolar, políticas, catálogo | Lectura | Lectura | CRUD |
| Estadísticas, reportes, bitácora | — | Su agenda (Excel) | Todo |

Todo está implementado con RLS y verificado en `supabase/tests/01_engine.test.sql`.

## Notificaciones

1. Un trigger sobre `appointments` crea la notificación interna para la contraparte y una fila en `notification_deliveries` por canal habilitado en sus preferencias.
2. Tras cada acción, `after()` de Next.js despacha la bandeja de salida sin retrasar la respuesta; el cron la reprocesa con reintentos exponenciales (2, 4, 8, 16 min; máximo 5 intentos).
3. Los canales implementan la interfaz `NotificationChannel` (`src/lib/notifications/channels`). Correo (Resend) está activo; WhatsApp Cloud API está implementado y desactivado por defecto. Agregar SMS o Web Push = implementar la interfaz y registrarla en `dispatcher.ts`.
4. La campana de la app recibe las notificaciones nuevas en tiempo real (Realtime + RLS).

## Tareas programadas

| Tarea | Frecuencia sugerida | Mecanismo |
|---|---|---|
| Recordatorios (`enqueue_due_reminders`) | cada 10 min | pg_cron (migración 0007) |
| Expirar solicitudes no respondidas | cada 30 min | pg_cron |
| Despacho de correos | inmediato + respaldo | `after()` + `/api/cron?task=dispatch` |
| Política de conservación | semanal | pg_cron / `/api/cron?task=retention` |

## Frontend

- **App Router** con grupos de rutas `(auth)` y `(app)`; el layout autenticado carga el perfil una sola vez por solicitud (`cache`) y entrega navegación por rol (barra lateral en escritorio, barra inferior + menú en móvil).
- **Server Components** leen datos con la sesión del usuario (RLS). **Server Actions** validan con Zod y llaman a las RPC; los errores de negocio de PostgreSQL (`P0001`) llegan ya redactados en español.
- **Sistema de diseño** propio sobre Tailwind 4 + Radix (patrones de shadcn/ui): tokens en `globals.css`, colores institucionales inyectados por escuela (`--brand`, `--accent`) con variantes derivadas por `color-mix`, tipografía Inter, componentes accesibles (foco visible, `aria-*`, selects nativos en móvil, objetivos táctiles ≥ 44 px, `prefers-reduced-motion`).
- **PWA**: `manifest.ts`, íconos (incluido *maskable*), service worker con caché de estáticos y página offline; nunca se almacenan en caché datos personales.
