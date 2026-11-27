/** Variables de entorno validadas. Falla temprano con un mensaje claro. */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Revisa .env.local (ver .env.example).`);
  }
  return value;
}

export const env = {
  supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  schoolSlug: process.env.NEXT_PUBLIC_SCHOOL_SLUG ?? "fsm",
  demoMode: process.env.NEXT_PUBLIC_DEMO_MODE === "true",
};

export function serverEnv() {
  return {
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
    cronSecret: process.env.CRON_SECRET,
    resendApiKey: process.env.RESEND_API_KEY,
    emailFrom: process.env.EMAIL_FROM ?? "Severo Conecta <no-reply@example.com>",
    whatsapp: {
      enabled: process.env.WHATSAPP_ENABLED === "true",
      phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
      accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
      templateName: process.env.WHATSAPP_TEMPLATE_NAME ?? "aviso_cita",
    },
  };
}
