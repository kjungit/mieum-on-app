import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef } from 'react';
import { BackHandler, Platform, StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { Button } from '@/components/button';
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
import { useTheme } from '@/hooks/use-theme';

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL;

// 촬영 원본(48MP 폰은 10MB를 넘기도 한다)을 그대로 base64로 웹에 넘기면 느리고 서버 10MB 한도에 걸린다.
// OCR엔 긴 변 1600px이면 충분하다.
const MAX_IMAGE_EDGE = 1600;

// React Native의 URL 구현은 origin 등 일부 속성을 지원하지 않던 이력이 있어 문자열로 직접 비교한다.
function originOf(url: string): string | null {
  const match = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]+)/i.exec(url);
  return match ? match[1].toLowerCase() : null;
}

function isFromWebApp(url: string): boolean {
  const webOrigin = WEB_URL ? originOf(WEB_URL) : null;
  return webOrigin !== null && originOf(url) === webOrigin;
}

// 우리 웹 앱 밖으로 나가는 링크(근거 자료 출처 등)는 WebView 안에서 열지 않는다. 안에서 열면 앱으로 돌아올 방법이
// 없다. http(s)는 앱 위에 뜨는 브라우저 시트로, 전화·메일 같은 스킴은 OS에 넘긴다.
function openOutside(url: string) {
  if (/^https?:/i.test(url)) {
    void WebBrowser.openBrowserAsync(url).catch(() => undefined);
  } else {
    void Linking.openURL(url).catch(() => undefined);
  }
}

// about:blank, data:, blob: 같은 내부 로드와 하위 프레임은 그대로 둔다. isTopFrame은 iOS에만 있다.
function shouldLoadInWebView(request: ShouldStartLoadRequest): boolean {
  if (request.isTopFrame === false || isFromWebApp(request.url)) {
    return true;
  }
  if (/^(about|data|blob|javascript):/i.test(request.url)) {
    return true;
  }
  openOutside(request.url);
  return false;
}

export default function WebViewScreen() {
  const { accessToken, signOut, refreshSession, adoptTokens } = useSession();
  const colorScheme = useColorScheme();
  const theme = useTheme();
  const webViewRef = useRef<WebView>(null);
  const hasLoadedOnce = useRef(false);
  const canGoBack = useRef(false);

  // Android 하드웨어 뒤로가기: 웹 안에서 뒤로 갈 페이지가 있으면 웹을 뒤로 보내고, 없을 때만 기본 동작(앱 종료)을 둔다.
  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current) {
        return false;
      }
      webViewRef.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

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
      const result = await ImagePicker.launchCameraAsync({ quality: 1 });
      if (result.canceled) {
        sendToWeb({ type: 'CAMERA_CANCELLED' });
        return;
      }

      const asset = result.assets[0];
      if (!asset?.uri) {
        sendToWeb({ type: 'CAMERA_ERROR', message: '촬영한 이미지를 불러오지 못했어요.' });
        return;
      }

      // 긴 변을 MAX_IMAGE_EDGE로 줄이고 JPEG로 다시 저장한 뒤에야 base64로 만든다 — 원본 base64는 수십 MB가 될 수 있다.
      const context = ImageManipulator.ImageManipulator.manipulate(asset.uri);
      if (asset.width > MAX_IMAGE_EDGE || asset.height > MAX_IMAGE_EDGE) {
        context.resize(asset.width >= asset.height ? { width: MAX_IMAGE_EDGE } : { height: MAX_IMAGE_EDGE });
      }
      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.8, base64: true });
      if (!saved.base64) {
        sendToWeb({ type: 'CAMERA_ERROR', message: '촬영한 이미지를 불러오지 못했어요.' });
        return;
      }

      sendToWeb({ type: 'IMAGE_CAPTURED', dataUrl: `data:image/jpeg;base64,${saved.base64}` });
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
      {/* Expo 57 Android는 edge-to-edge가 강제라 bottom도 받아야 웹 하단 탭이 시스템 바 뒤로 들어가지 않는다. */}
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <WebView
          ref={webViewRef}
          source={{ uri: WEB_URL }}
          // WebView 기본 배경은 흰색이라 다크 모드에서 로드·리로드 때 흰 화면이 번쩍인다.
          style={[styles.webview, { backgroundColor: theme.background }]}
          injectedJavaScriptBeforeContentLoaded={buildInitScript({
            token: accessToken,
            theme: colorScheme === 'dark' ? 'dark' : 'light',
            platform: Platform.OS === 'ios' ? 'ios' : 'android',
          })}
          onMessage={handleMessage}
          onLoadEnd={() => {
            hasLoadedOnce.current = true;
          }}
          onNavigationStateChange={(state) => {
            canGoBack.current = state.canGoBack;
          }}
          allowsBackForwardNavigationGestures
          onShouldStartLoadWithRequest={shouldLoadInWebView}
          // target="_blank" 링크는 새 창 대신 여기로 온다.
          onOpenWindow={(event) => openOutside(event.nativeEvent.targetUrl)}
          // 오프라인이거나 웹 서버에 닿지 못하면 흰 화면 대신 다시 시도할 수 있는 안내를 보여준다.
          renderError={() => <LoadErrorView onRetry={() => webViewRef.current?.reload()} />}
          // 메모리 부족 등으로 웹 콘텐츠 프로세스가 죽으면 흰 화면으로 남는다 — 다시 불러온다.
          onContentProcessDidTerminate={() => webViewRef.current?.reload()}
          onRenderProcessGone={() => webViewRef.current?.reload()}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

function LoadErrorView({ onRetry }: { onRetry: () => void }) {
  return (
    <ThemedView style={[StyleSheet.absoluteFill, styles.errorContainer]}>
      <ThemedText type="smallBold" style={styles.errorText}>
        화면을 불러오지 못했어요
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.errorText}>
        인터넷 연결을 확인한 뒤 다시 시도해주세요.
      </ThemedText>
      <Button label="다시 시도" onPress={onRetry} style={styles.retryButton} />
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
  retryButton: {
    marginTop: Spacing.two,
    alignSelf: 'stretch',
  },
});
