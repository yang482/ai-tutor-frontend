const localHost = globalThis.location?.hostname;
const loopbackHost = localHost === 'localhost' || localHost === '127.0.0.1' ? localHost : undefined;

const configuredApi: string | undefined = process.env.EXPO_PUBLIC_ADMIN_API_BASE_URL;

export const adminApiBaseUrl =
  configuredApi?.replace(
    /^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/,
    (match, protocol: string) => (loopbackHost ? protocol + loopbackHost : match),
  ) || `http://${loopbackHost ?? '127.0.0.1'}:8081`;
