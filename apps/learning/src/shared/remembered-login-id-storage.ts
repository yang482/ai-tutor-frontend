import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REMEMBERED_LOGIN_ID_KEY = 'aitutor.remembered-login-id';

export async function getRememberedLoginId() {
  try {
    if (Platform.OS !== 'web') {
      return await SecureStore.getItemAsync(REMEMBERED_LOGIN_ID_KEY);
    }
    return globalThis.localStorage?.getItem(REMEMBERED_LOGIN_ID_KEY) ?? null;
  } catch {
    return null;
  }
}

export async function saveRememberedLoginId(loginId: string) {
  try {
    if (Platform.OS !== 'web') {
      await SecureStore.setItemAsync(REMEMBERED_LOGIN_ID_KEY, loginId);
      return;
    }
    globalThis.localStorage?.setItem(REMEMBERED_LOGIN_ID_KEY, loginId);
  } catch {
    // 저장소를 사용할 수 없는 환경에서도 현재 로그인은 계속 진행한다.
  }
}

export async function clearRememberedLoginId() {
  try {
    if (Platform.OS !== 'web') {
      await SecureStore.deleteItemAsync(REMEMBERED_LOGIN_ID_KEY);
      return;
    }
    globalThis.localStorage?.removeItem(REMEMBERED_LOGIN_ID_KEY);
  } catch {
    // 저장소를 사용할 수 없는 환경에서는 별도로 삭제할 값이 없다.
  }
}
