/**
 * Single analytics entry point for the app.
 *
 * Every trackEvent() fans out to each provider that happens to be present
 * on the page:
 *  - Umami (self-hosted on the NAS, open source) — the main dashboard.
 *  - Cloudflare Zaraz — kept so the existing Zaraz → POST /api/events
 *    funnel table in mapagrama-api keeps working until it is retired.
 * Both are cookieless and both fail silently when missing.
 *
 * installAnalytics() adds two things no individual call site has to know
 * about:
 *  - Funnel steps that only exist as a landing URL (Stripe sends the
 *    buyer back to /pedido/gracias or /pedido/cancelado), recorded once
 *    per checkout session.
 *  - Lightweight JS error reporting (message + file only, capped per page)
 *    so front-end breakage shows up in the Umami dashboard without running
 *    a separate error tracker on the NAS.
 */
import { trackUmamiEvent, type AnalyticsParams } from "./umamiAnalytics";
import {
  trackEvent as trackZarazEvent,
  setUserProperty as setZarazProperty,
} from "./zarazAnalytics";

import { isOwnerBrowser } from "@/core/ownerMode";

export type { AnalyticsParams };

export function trackEvent(name: string, params?: AnalyticsParams): void {
  // The shop owner making Etsy files is not a customer (core/ownerMode.ts).
  if (isOwnerBrowser()) return;
  trackUmamiEvent(name, params);
  trackZarazEvent(name, params);
}

export function setUserProperty(name: string, value: AnalyticsParams[string]): void {
  setZarazProperty(name, value);
}

const MAX_ERRORS_PER_PAGE = 5;
let errorsSent = 0;

function shortSource(source: string | undefined): string {
  if (!source) return "";
  try {
    return new URL(source, window.location.href).pathname.split("/").pop() ?? "";
  } catch {
    return "";
  }
}

function reportError(message: string, source?: string): void {
  if (errorsSent >= MAX_ERRORS_PER_PAGE) return;
  errorsSent += 1;
  trackEvent("js_error", {
    message: message.slice(0, 140),
    source: shortSource(source),
    path: window.location.pathname,
  });
}

function trackReturnFromCheckout(): void {
  const { pathname, search } = window.location;
  const step =
    pathname === "/pedido/gracias"
      ? "purchase_completed"
      : pathname === "/pedido/cancelado"
        ? "checkout_cancelled"
        : null;
  if (!step) return;

  // The Umami script loads with `defer`, after this bundle may already have
  // run — wait for it briefly instead of dropping the most important event.
  const sessionId = new URLSearchParams(search).get("session_id") ?? "";
  const onceKey = `mapagrama:funnel:${step}:${sessionId}`;
  try {
    if (sessionStorage.getItem(onceKey)) return;
    sessionStorage.setItem(onceKey, "1");
  } catch {
    // Private mode etc. — worst case a reload counts twice.
  }
  const send = () => trackEvent(step);
  if ((window as unknown as { umami?: unknown }).umami || document.readyState === "complete") {
    send();
  } else {
    window.addEventListener("load", () => window.setTimeout(send, 0), { once: true });
  }
}

let installed = false;

export function installAnalytics(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (event) => {
    if (!event.message) return; // resource load errors have no message
    reportError(event.message, event.filename);
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    reportError(reason instanceof Error ? reason.message : String(reason ?? "unhandledrejection"));
  });

  trackReturnFromCheckout();
}
