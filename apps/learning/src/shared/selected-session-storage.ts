import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SELECTED_SESSION_KEY = 'aitutor.selected-session';

export async function getSelectedSessionId() {
  try {
    if (Platform.OS !== 'web') {
      return await SecureStore.getItemAsync(SELECTED_SESSION_KEY);
    }
    return globalThis.localStorage?.getItem(SELECTED_SESSION_KEY) ?? null;
  } catch {
    return null;
  }
}

export async function saveSelectedSessionId(sessionId: string) {
  try {
    if (Platform.OS !== 'web') {
      await SecureStore.setItemAsync(SELECTED_SESSION_KEY, sessionId);
      return;
    }
    globalThis.localStorage?.setItem(SELECTED_SESSION_KEY, sessionId);
  } catch {
    // 저장소를 사용할 수 없는 환경에서도 현재 세션 이용은 계속한다.
  }
}

export async function clearSelectedSessionId() {
  try {
    if (Platform.OS !== 'web') {
      await SecureStore.deleteItemAsync(SELECTED_SESSION_KEY);
      return;
    }
    globalThis.localStorage?.removeItem(SELECTED_SESSION_KEY);
  } catch {
    // 저장소를 사용할 수 없는 환경에서는 별도로 삭제할 값이 없다.
  }
}
