# Seguridad, privacidad y protección de datos

La plataforma trata datos de menores de edad. Estas son las medidas implementadas y las responsabilidades que quedan a cargo de la institución.

## Controles implementados

| Riesgo | Medida | Dónde |
|---|---|---|
| Acceso a datos de otros estudiantes o familias | RLS en todas las tablas; la familia sólo ve estudiantes con vínculo **aprobado** por la dirección; citas filtradas por participante | `migrations/…0005_rls.sql` |
| Exposición del horario laboral docente | Las familias no tienen permiso de lectura sobre jornada, clases ni horarios; sólo reciben espacios libres vía `get_available_slots`, que valida que el docente atienda a su hijo | `…0003_appointments.sql` |
| Escalamiento de privilegios | El rol se toma de `app_metadata` (sólo escribible con `service_role`); un trigger impide que un usuario cambie su rol, estado o escuela | `…0004`, prueba “escalamiento de privilegios” |
| Suplantación de tutor | Código institucional de 8 caracteres por estudiante (≈1.1 billones de combinaciones) + aprobación humana de la dirección. No se almacena la CURP | `request_student_link`, `admin_review_link` |
| Fuerza bruta de códigos | Máx. 5 intentos fallidos por hora por cuenta; mensaje genérico | `request_student_link` |
| Solicitudes fraudulentas / spam | Límite de solicitudes pendientes y diarias por familia (configurable); una cita activa por docente y estudiante; campo trampa anti-bots en el registro; límites de Supabase Auth | políticas escolares |
| Dobles reservaciones / condiciones de carrera | *Advisory lock* por docente + restricción `EXCLUDE` | prueba de concurrencia |
| Manipulación de citas desde el cliente | Sin permisos de escritura directa; toda transición pasa por RPC con validación de rol, estado y tiempo | `…0005_rls.sql` |
| Enumeración de usuarios | Recuperación de contraseña y registro responden igual exista o no la cuenta | `(auth)/actions.ts` |
| Sesiones | Cookies httpOnly de Supabase SSR; el proxy valida el JWT en cada solicitud (`getClaims`/`getUser`, nunca `getSession` en el servidor) | `lib/supabase/proxy.ts` |
| XSS / clickjacking / MIME sniffing | CSP restrictiva, `X-Frame-Options: DENY`, `nosniff`, HSTS, `Referrer-Policy`, `Permissions-Policy`; React escapa por defecto; correos con escape HTML | `next.config.ts` |
| Redirecciones abiertas | `next` sólo acepta rutas relativas internas | `auth/confirm`, `signIn` |
| Archivos maliciosos | Lista blanca de tipos MIME y tamaño máximo por bucket y en servidor; horarios en bucket privado con URL firmada de 10 min | `…0006_storage.sql` |
| Fuga de la clave `service_role` | Sólo se importa desde módulos `server-only` | `lib/supabase/admin.ts` |
| Endpoint de tareas programadas | `CRON_SECRET` con comparación en tiempo constante | `api/cron` |
| Trazabilidad | Bitácora automática de altas, cambios y bajas hechas por la dirección; historial completo de cada cita | `audit_log`, `appointment_events` |
| Observaciones sensibles | Las notas privadas del docente no son visibles para la familia **ni para la dirección**; restricción de BD impide compartirlas | `appointment_notes` |

## Conservación y eliminación

`apply_retention_policy()` (semanal):

- elimina notificaciones con más de 12 meses y entregas enviadas con más de 3 meses;
- elimina intentos de vinculación con más de 30 días;
- anonimiza el texto libre de las citas (motivo, mensajes, motivo de cancelación) al vencer `retention_months` (24 por defecto, configurable);
- elimina las observaciones privadas de citas fuera del periodo de conservación.

Los registros estructurales (fecha, estado, motivo categorizado) se conservan para estadísticas históricas por ciclo. Para atender una solicitud de **cancelación** (derecho ARCO), la dirección puede desactivar la cuenta y, con apoyo técnico, eliminar el usuario en Supabase Auth (los perfiles se borran en cascada; las citas históricas conservan la referencia anonimizable).

## Normativa aplicable (México)

- **Escuela pública**: Ley General de Protección de Datos Personales en Posesión de Sujetos Obligados (y su normativa estatal correspondiente). La Unidad de Transparencia de la autoridad educativa es la vía para derechos ARCO.
- **Escuela particular**: Ley Federal de Protección de Datos Personales en Posesión de los Particulares.
- Interés superior de la niñez (Ley General de los Derechos de Niñas, Niños y Adolescentes): se minimizan los datos del estudiante (nombre, grupo y matrícula opcional; no se guarda la CURP) y no se recaban datos sensibles.

El aviso de privacidad incluido (`/privacidad`) es una **base** que debe revisar y aprobar el área jurídica o de transparencia antes de su publicación oficial. Registra al responsable de datos personales en **Configuración → Políticas** para que aparezca en el aviso.

## Responsabilidades de la institución

- Entregar los códigos de vinculación de forma personal (boleta, junta, circular cerrada) y tratarlos como confidenciales.
- Revisar las solicitudes de vinculación contra el expediente del estudiante (casos de custodia, restricciones judiciales).
- Desactivar cuentas de personal que deja la escuela.
- Mantener `SUPABASE_SERVICE_ROLE_KEY` y `CRON_SECRET` fuera de repositorios y rotarlos ante cualquier sospecha.
- Activar respaldos y probar su restauración (ver `DESPLIEGUE.md`).

## Reporte de vulnerabilidades

Comunica cualquier hallazgo de seguridad directamente a la dirección de la escuela o al responsable técnico; no publiques detalles hasta que se corrija.
