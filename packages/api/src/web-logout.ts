interface FlagStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A server that accepts the request but never answers counts as unreachable after this long. */
const LOGOUT_TIMEOUT = 10_000;

/**
 * Browser logout that survives a lost connection. The refresh cookie is HttpOnly, so only the
 * server can remove it: until it does, a stored flag keeps the page from signing in again with
 * that cookie, also after a reload and in other tabs.
 */
export function createWebLogout(
  key: string,
  logout: (signal: AbortSignal) => Promise<void>,
  getStorage: () => FlagStorage | undefined = () => globalThis.localStorage,
) {
  // Only used when the browser has no storage or blocks it. Otherwise another tab could not clear it.
  let pendingInMemory = false;

  function setPending(value: boolean) {
    try {
      const storage = getStorage();
      if (value) {
        storage?.setItem(key, '1');
      } else {
        storage?.removeItem(key);
      }
      pendingInMemory = value && !storage;
    } catch {
      pendingInMemory = value;
    }
  }

  return {
    isPending() {
      try {
        return pendingInMemory || Boolean(getStorage()?.getItem(key));
      } catch {
        return pendingInMemory;
      }
    },
    /** Asks the server to end the login. Returns whether it did; if not, it stays pending. */
    async run() {
      setPending(true);
      try {
        await logout(AbortSignal.timeout(LOGOUT_TIMEOUT));
      } catch {
        return false;
      }
      setPending(false);
      return true;
    },
    /** A new login replaced the cookie. */
    clear: () => setPending(false),
  };
}
