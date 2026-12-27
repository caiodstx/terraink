import { fetchAdapter } from "@/core/http/fetchAdapter";
import { API_BASE_URL } from "@/core/config";
import type { CatalogResponse, ShippingEstimate } from "../domain/types";

export async function fetchCatalog(): Promise<CatalogResponse> {
  const res = await fetchAdapter.get(`${API_BASE_URL}/catalog`);
  if (!res.ok) {
    throw new Error(`No se pudo cargar el catálogo (${res.status}).`);
  }
  return res.json();
}

/** Delivery dates for a printed product; `second`: with a second city. */
export async function fetchShippingEstimate(variantId: string, second: boolean): Promise<ShippingEstimate> {
  const query = new URLSearchParams({ variantId, ...(second ? { second: "1" } : {}) });
  const res = await fetchAdapter.get(`${API_BASE_URL}/shipping-estimate?${query}`);
  if (!res.ok) {
    throw new Error(`No se pudieron cargar los plazos (${res.status}).`);
  }
  return res.json();
}

/** "Avísame cuando vuelva" on a sold-out frame. */
export async function createStockAlert(variantId: string, email: string): Promise<void> {
  const res = await fetchAdapter.post(`${API_BASE_URL}/stock-alerts`, JSON.stringify({ variantId, email }), {
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    throw new Error(`No se pudo guardar el aviso (${res.status}).`);
  }
}

export interface UploadDesignResult {
  designId: string;
  format: string;
}

/** A 300 dpi poster can take a minute or more on a slow phone connection. */
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

const CONNECTION_LOST_ERROR =
  "La conexión se ha cortado al subir tu póster. No has pagado nada y tu diseño sigue aquí: comprueba tu conexión y vuelve a intentarlo.";

const SERVER_DOWN_ERROR =
  "Ahora mismo no podemos guardar tu póster. No has pagado nada y tu diseño sigue aquí: espera unos minutos y vuelve a intentarlo.";

const RETRY_PAUSE_MS = 3000;

/** Tries twice: drawing the poster again takes the customer far longer. */
export async function uploadDesign(blob: Blob): Promise<UploadDesignResult> {
  const send = () =>
    fetchAdapter.post(
      `${API_BASE_URL}/designs`,
      blob,
      { headers: { "Content-Type": "image/png" } },
      UPLOAD_TIMEOUT_MS,
    );
  const sendAgain = async () => {
    await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSE_MS));
    return send();
  };
  let res: Response;
  try {
    // fetch throws a TypeError when the connection drops, and an AbortError
    // at the time limit: after 5 minutes there is no second try.
    res = await send().catch((err) => {
      if (err instanceof TypeError) return sendAgain();
      throw err;
    });
    if (res.status >= 500) res = await sendAgain();
  } catch (err) {
    throw Object.assign(new Error(CONNECTION_LOST_ERROR), { cause: err });
  }
  if (!res.ok) {
    const reason = `No se pudo subir el diseño (${res.status}).`;
    if (res.status >= 500) throw Object.assign(new Error(SERVER_DOWN_ERROR), { cause: reason });
    throw new Error(reason);
  }
  return res.json();
}

// Best-effort — see useCheckout.ts, callers should swallow failures here
// rather than block the purchase over a recovery-email nicety.
export async function uploadDesignPreview(designId: string, blob: Blob): Promise<void> {
  const res = await fetchAdapter.post(
    `${API_BASE_URL}/designs/${encodeURIComponent(designId)}/preview`,
    blob,
    { headers: { "Content-Type": "image/png" } },
  );
  if (!res.ok) {
    throw new Error(`No se pudo subir la vista previa (${res.status}).`);
  }
}

// Best-effort as well: the small clean JPEG shown in the order emails.
export async function uploadDesignThumbnail(designId: string, blob: Blob): Promise<void> {
  const res = await fetchAdapter.post(
    `${API_BASE_URL}/designs/${encodeURIComponent(designId)}/thumbnail`,
    blob,
    { headers: { "Content-Type": "image/jpeg" } },
  );
  if (!res.ok) {
    throw new Error(`No se pudo subir la miniatura (${res.status}).`);
  }
}

export interface OrderReferenceResult {
  found: boolean;
  reference?: string;
  status?: string;
  /** Digital-only order (no shipping). */
  digital?: boolean;
  digitalAddon?: boolean;
  /** Set once the file is ready, for digital-only orders. */
  downloadUrl?: string | null;
}

export async function fetchOrderReference(sessionId: string): Promise<OrderReferenceResult> {
  const res = await fetchAdapter.get(`${API_BASE_URL}/orders/by-session/${encodeURIComponent(sessionId)}`);
  if (res.status === 404) {
    return { found: false };
  }
  if (!res.ok) {
    throw new Error(`No se pudo obtener el pedido (${res.status}).`);
  }
  return res.json();
}

export interface CheckoutSessionResult {
  url: string;
}

export interface CheckoutItemInput {
  designId: string;
  format: string;
  variantId: string;
}

export interface DigitalOptions {
  /** "+ archivo digital" on a printed order. */
  digitalAddon?: boolean;
  /** Express consent required whenever a digital file is in the order. */
  digitalConsent?: boolean;
}

export async function createCheckoutSession(
  primary: CheckoutItemInput,
  secondItem?: CheckoutItemInput,
  digital: DigitalOptions = {},
): Promise<CheckoutSessionResult> {
  const res = await fetchAdapter.post(
    `${API_BASE_URL}/checkout`,
    JSON.stringify({
      ...primary,
      ...(secondItem ? { secondItem } : {}),
      ...(digital.digitalAddon ? { digitalAddon: true } : {}),
      ...(digital.digitalConsent ? { digitalConsent: true } : {}),
    }),
    { headers: { "Content-Type": "application/json" } },
  );
  if (!res.ok) {
    throw new Error(`No se pudo iniciar el pago (${res.status}).`);
  }
  return res.json();
}
