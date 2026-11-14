import {
  NotoSansKR_400Regular,
  NotoSansKR_500Medium,
  NotoSansKR_700Bold,
  NotoSansKR_900Black,
  useFonts,
} from '@expo-google-fonts/noto-sans-kr';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Sentry from '@sentry/react-native';
import { useColorScheme } from 'react-native';

import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

// 크래시·JS 오류 추적. DSN이 없으면(로컬) 아무것도 보내지 않는다. 성능 추적은 끈다 — 무료 플랜 한도를 오류에 쓴다.
// 소스맵 업로드(@sentry/react-native/expo 플러그인)는 Sentry 조직·프로젝트와 SENTRY_AUTH_TOKEN이 생기면 app.json에 붙인다.
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
Sentry.init({
  dsn: SENTRY_DSN,
  enabled: Boolean(SENTRY_DSN),
  environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ?? 'local',
  tracesSampleRate: 0,
  sendDefaultPii: false,
});

function SplashScreenController({ fontsReady }: { fontsReady: boolean }) {
  const { isLoading } = useSession();

  if (!isLoading && fontsReady) {
    SplashScreen.hide();
  }

  return null;
}

function RootNavigator() {
  const { accessToken } = useSession();

  return (
    <Stack>
      <Stack.Protected guard={!!accessToken}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!accessToken}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="sign-up" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    NotoSansKR_400Regular,
    NotoSansKR_500Medium,
    NotoSansKR_700Bold,
    NotoSansKR_900Black,
  });

  return (
    <SessionProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <SplashScreenController fontsReady={fontsLoaded || !!fontError} />
        <RootNavigator />
      </ThemeProvider>
    </SessionProvider>
  );
}

// 렌더 중 터지는 오류까지 잡도록 루트를 감싼다.
export default Sentry.wrap(RootLayout);
