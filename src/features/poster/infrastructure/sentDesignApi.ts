import { API_BASE_URL } from "@/core/config";
import { fetchAdapter } from "@/core/http/fetchAdapter";
import type { designToSend } from "./savedDesign";

/** /crear?diseno=<id>, the link in the email (mapagrama-api routes/savedDesigns.ts). */
export const SENT_DESIGN_PARAM = "diseno";

const SEND_ERRORS: Record<number, string> = {
  400: "Revisa el correo: no parece una dirección completa.",
  413: "Tu diseño pesa demasiado para guardarlo. Prueba con un icono propio más pequeño.",
  429: "Ahora mismo no podemos enviar más correos. Inténtalo más tarde.",
};
const SEND_ERROR = "No se ha podido enviar. Inténtalo de nuevo.";

/** Emails the customer a link to their design. Throws with a message for them. */
export async function sendDesignByEmail(
  email: string,
  design: ReturnType<typeof designToSend>,
  thumbnail?: string,
): Promise<void> {
  const res = await fetchAdapter
    .post(`${API_BASE_URL}/saved-designs`, JSON.stringify({ email, design, thumbnail }), {
      headers: { "Content-Type": "application/json" },
    })
    .catch(() => null);
  if (!res?.ok) throw new Error(SEND_ERRORS[res?.status ?? 0] ?? SEND_ERROR);
}

/** Null when there is no such design any more. */
export async function fetchSentDesign(id: string): Promise<unknown> {
  const res = await fetchAdapter.get(`${API_BASE_URL}/saved-designs/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`No se pudo abrir el diseño (${res.status}).`);
  return res.json();
}
