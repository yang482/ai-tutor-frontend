import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_TOKEN_KEY = 'aitutor.refresh-token';

export async function getRefreshToken() {
  if (Platform.OS === 'web') {
    return null;
  }
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function saveRefreshToken(token?: string) {
  if (Platform.OS === 'web' || !token) {
    return;
  }
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

export async function clearRefreshToken() {
  if (Platform.OS === 'web') {
    return;
  }
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}
