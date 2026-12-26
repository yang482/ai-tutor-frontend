type RefreshHandler = () => Promise<string | null>;
type ForbiddenHandler = (token: string) => Promise<void>;

export function createAuthSession() {
  let accessToken: string | null = null;
  let version = 0;
  let refresh: RefreshHandler | undefined;
  let forbidden: ForbiddenHandler | undefined;

  return {
    getAccessToken: () => accessToken,
    getSessionVersion: () => version,
    setAccessToken(token: string | null) {
      accessToken = token;
    },
    reset() {
      accessToken = null;
      version++;
    },
    connect(refreshHandler: RefreshHandler, forbiddenHandler: ForbiddenHandler) {
      refresh = refreshHandler;
      forbidden = forbiddenHandler;
      return () => {
        if (refresh === refreshHandler) {
          refresh = undefined;
          forbidden = undefined;
        }
      };
    },
    refreshAccessToken: async () => refresh?.() ?? null,
    onForbidden: async (token: string) => forbidden?.(token),
  };
}

export const learningAuthSession = createAuthSession();
