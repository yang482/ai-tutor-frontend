import { Platform } from 'react-native';

const localWebHost = Platform.OS === 'web' ? globalThis.location?.hostname : undefined;
const isLoopback = (host?: string) => host === 'localhost' || host === '127.0.0.1';
const localApiHost = isLoopback(localWebHost) ? localWebHost : '127.0.0.1';
function apiUrl(baseUrl: string | undefined, port: number) {
  return (
    baseUrl
      ?.replace(/\/$/, '')
      .replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/, (match, protocol: string) =>
        isLoopback(localWebHost) ? protocol + localWebHost : match,
      ) || `http://${localApiHost}:${port}`
  );
}

export const config = {
  apiBaseUrl: apiUrl(process.env.EXPO_PUBLIC_API_BASE_URL, 8080),
};
