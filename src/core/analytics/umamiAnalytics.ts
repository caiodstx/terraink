/**
 * Minimal Umami event wrapper (self-hosted, open source, cookieless).
 *
 * The tracker script isn't bundled or injected here: nginx adds it to every
 * HTML response (SPA shell, pre-rendered landing and the static SEO pages)
 * when UMAMI_WEBSITE_ID is set — see nginx.conf and deploy/analytics/.
 * Pageviews, including SPA route changes, are recorded by the script
 * itself; this file only forwards named funnel events.
 *
 * Umami stores no cookies and no personal data (it hashes IP + user agent
 * with a daily-rotating salt), so no consent banner is needed — same
 * reasoning as the Zaraz wrapper. Fails silently: analytics must never
 * break the app, and the script may be blocked or absent (localhost).
 */
export type AnalyticsParams = Record<string, string | number | boolean>;

interface UmamiApi {
  track: (eventName: string, eventData?: AnalyticsParams) => void;
}

function getUmami(): UmamiApi | null {
  const umami = (window as unknown as { umami?: UmamiApi }).umami;
  return umami && typeof umami.track === "function" ? umami : null;
}

// Umami limits event names to 50 characters.
const MAX_EVENT_NAME = 50;

export function trackUmamiEvent(name: string, params?: AnalyticsParams): void {
  const umami = getUmami();
  if (!umami) return;
  try {
    umami.track(name.slice(0, MAX_EVENT_NAME), params);
  } catch {
    // ignore
  }
}
