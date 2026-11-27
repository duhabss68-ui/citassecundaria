export interface OutgoingMessage {
  to: string;
  subject: string;
  title: string;
  body: string;
  link: string | null;
}

export interface SendResult { ok: boolean; providerId?: string; error?: string; skipped?: boolean }

/**
 * Contrato de un canal de notificación. Agregar un canal nuevo (SMS, push,
 * WhatsApp oficial) consiste en implementar esta interfaz y registrarlo en
 * dispatcher.ts — el resto del sistema no cambia.
 */
export interface NotificationChannel {
  readonly name: "email" | "whatsapp";
  isConfigured(): boolean;
  send(message: OutgoingMessage): Promise<SendResult>;
}
