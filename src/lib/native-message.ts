// mieum-on-web(../mieum-on-web/src/types/bridge.ts)과 공유하는 브릿지 계약의 네이티브 쪽 구현.
//
// react-native-webview는 최초 로드 전 주입(injectedJavaScriptBeforeContentLoaded)만 지원하고,
// 로드 후 네이티브 → 웹 전달은 postMessage API가 아니라 ref.injectJavaScript(code)로 임의의
// JS를 실행시키는 방식만 제공한다. 웹 쪽 native-bridge.ts는 window/document의 'message'
// 이벤트를 구독하고 있으므로, 여기서는 그 이벤트를 흉내 낸 MessageEvent를 직접 dispatch한다.

export type NativeTheme = 'light' | 'dark';
export type NativePlatform = 'ios' | 'android';

export interface NativeBridgeInit {
  token: string | null;
  theme: NativeTheme;
  platform: NativePlatform;
}

export type NativeToWebMessage =
  | { type: 'TOKEN_REFRESH'; token: string }
  // AUTH_EXPIRED에 대한 응답으로, 재발급을 하지 못했을 때 보낸다(오프라인·서버 장애 등). 받은 웹은 기다리던
  // 요청을 바로 실패시킨다 — 이 메시지가 없던 시절 웹은 타임아웃까지 기다렸다.
  | { type: 'TOKEN_REFRESH_FAILED' }
  | { type: 'THEME_CHANGE'; theme: NativeTheme }
  | { type: 'IMAGE_CAPTURED'; dataUrl: string }
  | { type: 'CAMERA_CANCELLED' }
  | { type: 'CAMERA_ERROR'; message: string };

export type WebToNativeMessage =
  | { type: 'LOGOUT' }
  | { type: 'AUTH_EXPIRED' }
  | { type: 'NAVIGATE_NATIVE'; route: string }
  | { type: 'REQUEST_CAMERA' }
  // 웹이 서버에서 새 토큰 쌍을 직접 받은 경우(비밀번호 변경 등) 네이티브에 넘긴다. refresh 토큰은 네이티브만
  // 보관하므로 웹은 저장하지 않고 받은 즉시 이 메시지로 전달만 한다.
  | { type: 'SESSION_UPDATED'; accessToken: string; refreshToken: string };

export function buildInitScript(init: NativeBridgeInit): string {
  return `window.__NATIVE_BRIDGE__ = ${JSON.stringify(init)}; true;`;
}

// window에만 한 번 보낸다. 웹은 window와 document를 둘 다 구독하는데(RN 기본 postMessage가 플랫폼마다
// 다른 곳으로 보내던 시절의 호환), 양쪽에 다 보내면 같은 메시지를 두 번 처리한다 — 촬영 한 번에 OCR 업로드가
// 두 번 나가던 원인이었다.
export function buildDispatchScript(message: NativeToWebMessage): string {
  const payload = JSON.stringify(JSON.stringify(message));
  return `(function () {
    try {
      window.dispatchEvent(new MessageEvent('message', { data: ${payload} }));
    } catch (e) {}
  })(); true;`;
}

export function parseWebToNativeMessage(data: string): WebToNativeMessage | null {
  try {
    const parsed = JSON.parse(data) as Partial<WebToNativeMessage>;
    if (parsed && typeof parsed.type === 'string') {
      return parsed as WebToNativeMessage;
    }
  } catch {
    // 브릿지 메시지가 아닌 데이터는 무시한다.
  }
  return null;
}
