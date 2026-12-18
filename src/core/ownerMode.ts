/**
 * Owner mode: the shop owner's own browser, used to make the files for
 * Etsy orders. Opening /crear#tienda shows a key box; the key lives in
 * the owner's password manager and never travels in an address, so it
 * stays out of server, Cloudflare and analytics logs. The browser keeps
 * the key itself and only its hash is here (this code is public), so
 * copying the hash into localStorage does not unlock the panel.
 *
 * It is a convenience, not a lock: the full-size file is drawn in the
 * browser, and anyone can build this public code locally.
 */
export const OWNER_KEY_SHA256 = "3f14af0bed545439b5b32c1f283879fd8413d274c5b15b40adfe5a36f8ce1730";

const STORAGE_KEY = "mapagrama.owner";
const UMAMI_OFF = "umami.disabled";
export const OWNER_LOGIN_HASH = "#tienda";

type KeyStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function matchesKeyHash(key: string, hash: string): Promise<boolean> {
  if (!key) return false;
  return (await sha256Hex(key)) === hash;
}

export function ownerStorage(): KeyStore | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Checks the stored key; anything that is not the key is forgotten. */
export async function checkStoredOwnerKey(store: KeyStore, hash = OWNER_KEY_SHA256): Promise<boolean> {
  const stored = store.getItem(STORAGE_KEY);
  if (stored === null) return false;
  if (await matchesKeyHash(stored, hash)) return true;
  leaveOwnerMode(store);
  return false;
}

export async function enterOwnerKey(store: KeyStore, key: string, hash = OWNER_KEY_SHA256): Promise<boolean> {
  if (!(await matchesKeyHash(key.trim(), hash))) return false;
  store.setItem(STORAGE_KEY, key.trim());
  store.setItem(UMAMI_OFF, "1");
  return true;
}

export function leaveOwnerMode(store: KeyStore): void {
  store.removeItem(STORAGE_KEY);
  store.removeItem(UMAMI_OFF);
}

/**
 * Synchronous check for analytics. Faking it only hides the faker's own
 * visits from the stats, so it does not need the key check.
 */
export function hasOwnerFlag(store: KeyStore | null): boolean {
  return store?.getItem(STORAGE_KEY) != null;
}

export function isOwnerBrowser(): boolean {
  return hasOwnerFlag(ownerStorage());
}
