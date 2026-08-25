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
  | { type: 'THEME_CHANGE'; theme: NativeTheme }
  | { type: 'IMAGE_CAPTURED'; dataUrl: string }
  | { type: 'CAMERA_CANCELLED' }
  | { type: 'CAMERA_ERROR'; message: string };

export type WebToNativeMessage =
  | { type: 'LOGOUT' }
  | { type: 'AUTH_EXPIRED' }
  | { type: 'NAVIGATE_NATIVE'; route: string }
  | { type: 'REQUEST_CAMERA' };

export function buildInitScript(init: NativeBridgeInit): string {
  return `window.__NATIVE_BRIDGE__ = ${JSON.stringify(init)}; true;`;
}

export function buildDispatchScript(message: NativeToWebMessage): string {
  const payload = JSON.stringify(JSON.stringify(message));
  return `(function () {
    try {
      var evt = new MessageEvent('message', { data: ${payload} });
      window.dispatchEvent(evt);
      document.dispatchEvent(evt);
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
