import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// expo-secure-store는 웹에서 지원되지 않으므로 웹 빌드(app.json의 web output)에서는
// localStorage로 대체한다. 네이티브 셸의 주 타깃은 iOS/Android이지만 웹 빌드도
// 깨지지 않도록 방어한다.
export async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // 저장 불가 환경(프라이빗 모드 등)은 조용히 무시한다.
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // no-op
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
