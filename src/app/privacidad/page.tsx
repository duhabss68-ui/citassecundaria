import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSchool } from "@/lib/auth";

export const metadata: Metadata = { title: "Aviso de privacidad" };

/**
 * Aviso de privacidad integral.
 * IMPORTANTE: es una base redactada conforme a la normativa mexicana vigente;
 * debe ser revisado y aprobado por la Unidad de Transparencia / área jurídica
 * de la autoridad educativa antes de su publicación oficial.
 */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8"><h2 className="mb-2 text-lg font-semibold">{title}</h2><div className="space-y-3 text-[15px] leading-relaxed text-ink/80">{children}</div></section>
  );
}

export default async function PrivacyPage() {
  const school = await getSchool().catch(() => null);
  let officer: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("school_policies").select("privacy_officer_contact").maybeSingle();
    officer = data?.privacy_officer_contact ?? null;
  } catch { /* visitante anónimo: sin acceso a políticas */ }
  const name = school?.name ?? "Escuela Secundaria Francisco Severo Maldonado";

  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
      <Link href="/" className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"><ChevronLeft className="size-4" /> Volver</Link>
      <p className="text-sm font-semibold uppercase tracking-wider text-ink">Severo Conecta</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Aviso de privacidad integral</h1>
      <p className="mt-2 text-muted">Última actualización: noviembre de 2026</p>

      <Section title="1. Responsable del tratamiento">
        <p><strong>{name}</strong>{school?.address ? `, con domicilio en ${school.address}` : ""}, es responsable del tratamiento de los datos personales que se recaban a través de la plataforma Severo Conecta, en términos de la Ley General de Protección de Datos Personales en Posesión de Sujetos Obligados y demás normativa aplicable.</p>
      </Section>

      <Section title="2. Datos personales que se recaban">
        <p><strong>De madres, padres y tutores:</strong> nombre completo, número de celular (con el que se accede a la plataforma), correo electrónico (opcional), parentesco con el estudiante y registro de las reuniones solicitadas.</p>
        <p><strong>De estudiantes (menores de edad):</strong> nombre, grado y grupo, matrícula (opcional) y los acuerdos que el personal docente decida registrar sobre su seguimiento académico. No se recaba la CURP. La relación con el tutor se valida con un código institucional y la aprobación de la dirección.</p>
        <p><strong>Del personal docente:</strong> nombre, correo institucional, fotografía (opcional), horario laboral y asignaturas que imparte.</p>
        <p>No se recaban datos personales sensibles. Se solicita no incluir información de salud u otra información sensible en los campos de texto libre.</p>
      </Section>

      <Section title="3. Finalidades">
        <p><strong>Finalidades necesarias:</strong> (a) crear y verificar cuentas; (b) validar la relación entre tutores y estudiantes; (c) agendar, confirmar, reprogramar y cancelar reuniones presenciales; (d) enviar confirmaciones, recordatorios y avisos escolares; (e) registrar acuerdos y dar seguimiento al proceso educativo; (f) mantener la seguridad e integridad de la plataforma.</p>
        <p><strong>Finalidad secundaria:</strong> elaborar estadísticas institucionales <em>agregadas</em> sobre participación familiar para la mejora educativa. Estas estadísticas no identifican a personas.</p>
      </Section>

      <Section title="4. Transferencias y encargados">
        <p>Los datos no se venden ni se transfieren a terceros, salvo requerimiento de autoridad competente. Para operar la plataforma se utilizan proveedores tecnológicos que actúan como encargados (alojamiento de base de datos y aplicación, y envío de correos), obligados contractualmente a proteger la información y a no usarla para fines propios.</p>
      </Section>

      <Section title="5. Medidas de seguridad">
        <p>Conexiones cifradas, contraseñas y NIP protegidos (nunca se guardan en texto legible), bloqueo temporal tras intentos fallidos, control de acceso por rol, aislamiento de datos a nivel de base de datos (cada familia sólo accede a la información de sus propios hijos), registro de acciones administrativas y respaldos periódicos.</p>
      </Section>

      <Section title="6. Conservación">
        <p>Los datos se conservan durante el tiempo necesario para las finalidades descritas. El texto libre de las citas y las observaciones privadas del personal docente se eliminan o anonimizan automáticamente al concluir el periodo de conservación definido por la escuela; las notificaciones se eliminan a los 12 meses.</p>
      </Section>

      <Section title="7. Derechos ARCO y revocación del consentimiento">
        <p>Puedes ejercer tus derechos de Acceso, Rectificación, Cancelación y Oposición, así como solicitar la portabilidad de tus datos o revocar tu consentimiento, mediante solicitud ante la Unidad de Transparencia de la autoridad educativa o directamente en la dirección de la escuela{officer ? <>, a través de: <strong>{officer}</strong></> : ""}. La solicitud deberá incluir tu nombre, el medio para recibir respuesta, la descripción de los datos y el derecho que deseas ejercer, acompañada de identificación oficial.</p>
        <p>También puedes actualizar tus datos de contacto en cualquier momento desde «Mi perfil».</p>
      </Section>

      <Section title="8. Cambios al aviso de privacidad">
        <p>Cualquier modificación se publicará en esta página y se notificará dentro de la plataforma.</p>
      </Section>
    </main>
  );
}
