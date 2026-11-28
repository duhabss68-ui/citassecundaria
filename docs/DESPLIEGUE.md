# Guía de despliegue

Costo inicial: **$0** con los planes gratuitos de Supabase y Vercel, suficiente para una escuela. Para producción formal se recomienda Supabase Pro (respaldos diarios con PITR opcional, sin pausa por inactividad) y un dominio institucional.

## 1. Supabase

1. Crea un proyecto en https://supabase.com (región `us-east-1` o la más cercana disponible).
2. Aplica las migraciones y los datos iniciales:

```bash
supabase link --project-ref <tu-ref>
```

```bash
supabase db push
```

```bash
psql "$SUPABASE_DB_URL" -f supabase/seed.sql
```

   > También puedes pegar cada archivo de `supabase/migrations/` en el SQL Editor, en orden, y después `seed.sql`.

3. **Authentication → URL Configuration**
   - *Site URL*: `https://tu-dominio`
   - *Redirect URLs*: `https://tu-dominio/auth/confirm`, `https://tu-dominio/auth/callback`
4. **Authentication → Email Templates**: copia el contenido de `supabase/templates/confirmation.html`, `recovery.html` y `email_change.html`. Son necesarios porque la app usa el flujo seguro `token_hash` (`/auth/confirm`).
5. **Authentication → SMTP**: configura un SMTP propio (p. ej. Resend SMTP) — el SMTP integrado de Supabase sólo permite unos pocos correos por hora.
6. **Authentication → Providers → Email**: activa “Confirm email” y una longitud mínima de 8. Opcional: activa CAPTCHA (hCaptcha/Turnstile) para el registro.
7. **Database → Extensions**: verifica que `pg_cron` esté habilitada (la migración 0007 programa recordatorios, expiración y conservación). Si no está disponible, usa el cron HTTP del paso 3.
8. Valida el ciclo escolar y el calendario cargados por `seed.sql` (fechas referenciales) contra el calendario oficial de la SEP desde **Configuración** y **Calendario escolar** en la app.

## 2. Vercel

1. Importa el repositorio en https://vercel.com/new (framework detectado: Next.js).
2. Variables de entorno (Production y Preview):

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clave pública (anon / publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | clave secreta (service_role) — **sólo servidor** |
| `NEXT_PUBLIC_SITE_URL` | `https://tu-dominio` |
| `NEXT_PUBLIC_SCHOOL_SLUG` | `fsm` |
| `NEXT_PUBLIC_DEMO_MODE` | `false` en producción |
| `CRON_SECRET` | cadena aleatoria larga (`openssl rand -hex 32`) |
| `RESEND_API_KEY`, `EMAIL_FROM` | para correos de notificación |

3. Despliega y agrega tu dominio (**Settings → Domains**).

## 3. Tareas programadas

- **pg_cron** (recomendado) ya ejecuta recordatorios cada 10 min, expiración cada 30 min y conservación semanal.
- **Despacho de correos**: ocurre inmediatamente tras cada acción. `vercel.json` programa un respaldo diario (`/api/cron?task=all`), compatible con el plan Hobby. En Vercel Pro puedes cambiarlo a cada 10 minutos (`*/10 * * * *`).
- Alternativa sin Vercel Pro: llama el endpoint desde pg_cron con `pg_net`, o desde cualquier programador externo:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" "https://tu-dominio/api/cron?task=dispatch"
```

## 4. Primera puesta en marcha

1. Crea la cuenta de Dirección:

```bash
npm run create:admin -- --email directora@escuela.edu.mx --name "Nombre Completo"
```

2. En **Configuración**: datos de la escuela, logotipo, colores, políticas y responsable de datos personales.
3. En **Grados, grupos y materias**: crea los grupos del ciclo.
4. En **Estudiantes**: importa la lista de estudiantes (plantilla Excel: nombre, grado, grupo y matrícula opcional) y descarga los **códigos de vinculación** desde Reportes para entregarlos a cada familia (boleta, circular o junta).
5. En **Docentes**: registra al personal; cada docente recibe su enlace de activación, configura su horario y habilita sus horarios de atención.
6. Imprime el **cartel QR** (Reportes) y difúndelo.

## 5. Correo (Resend)

1. Crea una cuenta en https://resend.com, verifica el dominio institucional (registros SPF/DKIM).
2. Define `RESEND_API_KEY` y `EMAIL_FROM="Severo Conecta <citas@tu-dominio>"`.
3. Sin estas variables la plataforma funciona igual: las notificaciones internas se muestran y los correos quedan como “omitidos” en `notification_deliveries`.

## 6. WhatsApp (fase posterior)

1. Cuenta de WhatsApp Business Platform (Meta) con número verificado.
2. Plantilla aprobada de categoría *Utility*, idioma `es_MX`, con dos variables: `{{1}}` título y `{{2}}` mensaje.
3. Variables: `WHATSAPP_ENABLED=true`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_TEMPLATE_NAME`.
4. Las familias activan el canal desde **Mi perfil** (requiere teléfono).

## 7. Respaldos y recuperación

- Supabase Pro realiza respaldos diarios automáticos (7 días); activa PITR si se requiere recuperación a un punto en el tiempo.
- Respaldo lógico adicional (semanal, fuera de Supabase):

```bash
pg_dump "$SUPABASE_DB_URL" --schema=public --schema=auth --no-owner -Fc -f severo_$(date +%F).dump
```

- Guarda los respaldos cifrados en un almacenamiento institucional con acceso restringido y prueba la restauración cada ciclo escolar:

```bash
pg_restore --no-owner -d "$RESTORE_DB_URL" severo_AAAA-MM-DD.dump
```

## 8. Otra escuela (multi-escuela)

Cada escuela es una fila en `schools` con su propia política, ciclos, catálogo, marca y calendario. Para una segunda escuela en el mismo proyecto inserta la escuela y su política, y despliega una instancia con `NEXT_PUBLIC_SCHOOL_SLUG` distinto (o un subdominio por escuela). Los datos quedan aislados por `school_id` en todas las políticas RLS.

## 9. Verificación previa a producción

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

```bash
PGHOST=localhost PGUSER=postgres npm run test:db
```

Además: registra una familia de prueba, vincúlala, agenda, confirma desde el docente, verifica correos, descarga el comprobante y revisa el panel.
