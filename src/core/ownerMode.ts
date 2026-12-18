/**
 * Owner mode: the shop owner's own browser, used to make the files for
 * Etsy orders. Opening /crear?dueno=<key> once turns it on; the key lives
 * in the owner's password manager and only its hash is here (this code
 * is public). It is a convenience, not a lock: the full-size file is
 * drawn in the browser, and anyone can build this public code locally.
 */
export const OWNER_KEY_SHA256 = "3f14af0bed545439b5b32c1f283879fd8413d274c5b15b40adfe5a36f8ce1730";

const STORAGE_KEY = "mapagrama.owner";

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function matchesKeyHash(key: string, hash: string): Promise<boolean> {
  if (!key) return false;
  return (await sha256Hex(key)) === hash;
}

export function readOwnerKeyParam(search: string): { key: string; cleanSearch: string } | null {
  const params = new URLSearchParams(search);
  const key = params.get("dueno");
  if (key === null) return null;
  params.delete("dueno");
  const rest = params.toString();
  return { key, cleanSearch: rest ? `?${rest}` : "" };
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function isOwnerBrowser(): boolean {
  return storage()?.getItem(STORAGE_KEY) === OWNER_KEY_SHA256;
}

/**
 * Reads ?dueno= from the address. The right key turns owner mode on,
 * "salir" turns it off, and the key never stays in the address bar or
 * the history. Umami's own switch keeps the owner's visits out of the
 * stats too.
 */
export async function applyOwnerKeyFromUrl(): Promise<boolean> {
  const found = readOwnerKeyParam(window.location.search);
  const store = storage();
  if (found && store) {
    window.history.replaceState(null, "", window.location.pathname + found.cleanSearch + window.location.hash);
    if (found.key === "salir") {
      store.removeItem(STORAGE_KEY);
      store.removeItem("umami.disabled");
    } else if (await matchesKeyHash(found.key, OWNER_KEY_SHA256)) {
      store.setItem(STORAGE_KEY, OWNER_KEY_SHA256);
      store.setItem("umami.disabled", "1");
    }
  }
  return isOwnerBrowser();
}
