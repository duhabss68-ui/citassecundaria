import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";

/** Enlace universal a una cita (QR del comprobante): dirige a la vista de cada rol. */
export default async function CitaRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await requireSession();
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/inicio");
  if (profile.role === "guardian") redirect(`/familia/citas/${id}`);
  if (profile.role === "teacher") redirect(`/docente/citas/${id}`);
  redirect(`/admin/citas`);
}
