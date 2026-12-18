import { giftDeadlineNotice } from "@/features/checkout/domain/giftDeadline";
import type { ShippingEstimate } from "@/features/checkout/domain/types";

const ASK = "¿Es para Reyes?";

/**
 * The landing's top line from the day a printed poster can no longer make
 * Christmas until Reyes: the cheapest shipping that still arrives, with
 * Gelato's dates, or the file when nothing printed does. Dates are
 * YYYY-MM-DD. null the rest of the year, or without dates.
 */
export function reyesBanner(today: string, estimate: ShippingEstimate | null): string | null {
  const notice = giftDeadlineNotice(today, estimate);
  const afterChristmas = today >= `${today.slice(0, 4)}-12-25` || today <= `${today.slice(0, 4)}-01-05`;

  let way = notice?.reyes ?? null;
  if (!notice) {
    // On time for everything: only worth saying between Christmas and Reyes.
    if (!afterChristmas || !estimate?.normalBy) return null;
    way = "normal";
  }

  if (way === "express" && estimate?.express) {
    const price = (estimate.expressCents / 100).toFixed(2).replace(".", ",");
    return `${ASK} Con envío exprés (${price} €), entrega estimada ${estimate.express}.`;
  }
  if (way === "normal" && estimate?.normal) {
    return `${ASK} Con el envío incluido, entrega estimada ${estimate.normal}.`;
  }
  return `${ASK} El archivo digital te llega por correo al pagar, para imprimirlo tú.`;
}
