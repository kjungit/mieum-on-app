import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import {
  buildDispatchScript,
  buildInitScript,
  parseWebToNativeMessage,
  type NativeToWebMessage,
} from '@/lib/native-message';
import { useSession } from '@/lib/session';

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL;

// React Native의 URL 구현은 origin 등 일부 속성을 지원하지 않던 이력이 있어 문자열로 직접 비교한다.
function originOf(url: string): string | null {
  const match = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]+)/i.exec(url);
  return match ? match[1].toLowerCase() : null;
}

function isFromWebApp(url: string): boolean {
  const webOrigin = WEB_URL ? originOf(WEB_URL) : null;
  return webOrigin !== null && originOf(url) === webOrigin;
}

export default function WebViewScreen() {
  const { accessToken, signOut, refreshSession, adoptTokens } = useSession();
  const colorScheme = useColorScheme();
  const webViewRef = useRef<WebView>(null);
  const hasLoadedOnce = useRef(false);

  const sendToWeb = (message: NativeToWebMessage) => {
    webViewRef.current?.injectJavaScript(buildDispatchScript(message));
  };

  useEffect(() => {
    if (!hasLoadedOnce.current) {
      return;
    }
    sendToWeb({ type: 'THEME_CHANGE', theme: colorScheme === 'dark' ? 'dark' : 'light' });
  }, [colorScheme]);

  const handleCameraRequest = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      sendToWeb({ type: 'CAMERA_ERROR', message: '카메라 권한이 필요해요.' });
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.8 });
      if (result.canceled) {
        sendToWeb({ type: 'CAMERA_CANCELLED' });
        return;
      }

      const asset = result.assets[0];
      if (!asset?.base64) {
        sendToWeb({ type: 'CAMERA_ERROR', message: '촬영한 이미지를 불러오지 못했어요.' });
        return;
      }

      const mimeType = asset.mimeType ?? 'image/jpeg';
      sendToWeb({ type: 'IMAGE_CAPTURED', dataUrl: `data:${mimeType};base64,${asset.base64}` });
    } catch {
      sendToWeb({ type: 'CAMERA_ERROR', message: '촬영 중 오류가 발생했어요.' });
    }
  };

  // 웹이 401을 받으면 곧바로 로그아웃시키지 않고 먼저 재발급을 시도한다. 성공하면 새 토큰을 웹에 넘겨 실패한
  // 요청을 재시도하게 하고, 실패하면 TOKEN_REFRESH_FAILED로 알려 웹이 기다리지 않고 바로 실패 처리하게 한다.
  // 서버가 세션을 거절한 경우엔 refreshSession이 이미 로그아웃시켜 곧 로그인 화면으로 넘어가지만, 그 전에
  // 웹이 기다리던 요청도 정리되도록 똑같이 알린다.
  const handleAuthExpired = async () => {
    let newAccessToken: string | null = null;
    try {
      newAccessToken = await refreshSession();
    } catch {
      // 키체인 접근 실패(iOS 기기 잠금 중 등)처럼 재발급 전후의 저장소 작업이 던질 수 있다. 어떤 경우에도
      // 웹이 응답을 받아야 타임아웃까지 요청을 붙잡고 있지 않는다.
    }
    sendToWeb(newAccessToken ? { type: 'TOKEN_REFRESH', token: newAccessToken } : { type: 'TOKEN_REFRESH_FAILED' });
  };

  // 세션 자체를 바꾸는 메시지라, 우리 웹 앱(WEB_URL)에서 온 것만 받는다. WebView 안에서 다른 사이트로 이동한 뒤
  // 그 페이지가 보낸 토큰을 받아들이면 사용자가 모르는 계정으로 로그인될 수 있다.
  const handleSessionUpdated = async (event: WebViewMessageEvent, accessToken: unknown, refreshToken: unknown) => {
    if (!isFromWebApp(event.nativeEvent.url) || typeof accessToken !== 'string' || typeof refreshToken !== 'string') {
      return;
    }
    await adoptTokens({ accessToken, refreshToken });
    sendToWeb({ type: 'TOKEN_REFRESH', token: accessToken });
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    const message = parseWebToNativeMessage(event.nativeEvent.data);
    if (!message) {
      return;
    }

    switch (message.type) {
      case 'LOGOUT':
        void signOut();
        break;
      case 'AUTH_EXPIRED':
        void handleAuthExpired();
        break;
      case 'NAVIGATE_NATIVE':
        // 아직 별도 네이티브 라우트가 없다 — 향후 확장 지점.
        console.log('[bridge] NAVIGATE_NATIVE:', message.route);
        break;
      case 'SESSION_UPDATED':
        void handleSessionUpdated(event, message.accessToken, message.refreshToken).catch(() => undefined);
        break;
      case 'REQUEST_CAMERA':
        void handleCameraRequest();
        break;
    }
  };

  if (!WEB_URL) {
    return (
      <ThemedView style={styles.errorContainer}>
        <ThemedText type="smallBold" style={styles.errorText}>
          EXPO_PUBLIC_WEB_URL이 설정되지 않았어요.
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.errorText}>
          .env 파일에 EXPO_PUBLIC_WEB_URL을 설정해주세요.
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <WebView
          ref={webViewRef}
          source={{ uri: WEB_URL }}
          style={styles.webview}
          injectedJavaScriptBeforeContentLoaded={buildInitScript({
            token: accessToken,
            theme: colorScheme === 'dark' ? 'dark' : 'light',
            platform: Platform.OS === 'ios' ? 'ios' : 'android',
          })}
          onMessage={handleMessage}
          onLoadEnd={() => {
            hasLoadedOnce.current = true;
          }}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  errorText: {
    textAlign: 'center',
  },
});
