import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { ApiError, login, logout, reissue, signUp } from '@/lib/api/auth';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/lib/secure-storage';

const ACCESS_TOKEN_KEY = 'mieumon_access_token';
const REFRESH_TOKEN_KEY = 'mieumon_refresh_token';

interface SessionContextValue {
  accessToken: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUpAndSignIn: (email: string, password: string, nickname: string) => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * 저장된 refresh 토큰으로 access 토큰을 다시 받는다. 성공하면 새 access 토큰을, 세션을 이어갈 수 없으면
   * (refresh 토큰 없음/만료/폐기, 탈퇴 계정) 로그아웃한 뒤 null을 돌려준다.
   */
  refreshSession: () => Promise<string | null>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession은 SessionProvider 내부에서만 사용할 수 있습니다.');
  }
  return context;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // 웹뷰는 동시에 나간 여러 요청이 각각 401을 받으면 AUTH_EXPIRED를 여러 번 보낸다. 서버가 재발급 때 refresh
  // 토큰을 회전시키므로, 같은 토큰으로 두 번 재발급하면 두 번째는 실패해 멀쩡한 세션이 로그아웃된다 —
  // 진행 중인 재발급이 있으면 새로 요청하지 않고 그 결과를 함께 기다린다.
  const refreshInFlight = useRef<Promise<string | null> | null>(null);

  useEffect(() => {
    getSecureItem(ACCESS_TOKEN_KEY)
      .then((token) => setAccessToken(token))
      .finally(() => setIsLoading(false));
  }, []);

  const persistTokens = async (tokens: { accessToken: string; refreshToken: string }) => {
    await Promise.all([
      setSecureItem(ACCESS_TOKEN_KEY, tokens.accessToken),
      setSecureItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
    ]);
    setAccessToken(tokens.accessToken);
  };

  const clearLocalTokens = async () => {
    setAccessToken(null);
    await Promise.all([deleteSecureItem(ACCESS_TOKEN_KEY), deleteSecureItem(REFRESH_TOKEN_KEY)]);
  };

  const signIn = async (email: string, password: string) => {
    const tokens = await login({ email, password });
    await persistTokens(tokens);
  };

  const signUpAndSignIn = async (email: string, password: string, nickname: string) => {
    await signUp({ email, password, nickname });
    // 가입 API는 토큰을 내려주지 않으므로, 가입 직후 자동으로 로그인한다.
    await signIn(email, password);
  };

  const signOut = async () => {
    const refreshToken = await getSecureItem(REFRESH_TOKEN_KEY);
    await clearLocalTokens();
    if (refreshToken) {
      // 서버에서도 refresh 토큰을 폐기해야 기기에서 토큰이 새어 나가도 재발급에 쓸 수 없다. 로컬 로그아웃은
      // 이미 끝났으므로, 네트워크 오류 등으로 서버 호출이 실패해도 사용자를 붙잡지 않는다 — 남은 토큰은
      // 만료되면 서버 배치(ExpiredRefreshTokenCleanupJob)가 정리한다.
      await logout({ refreshToken }).catch(() => undefined);
    }
  };

  const reissueOnce = async (): Promise<string | null> => {
    const refreshToken = await getSecureItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      await clearLocalTokens();
      return null;
    }
    try {
      const tokens = await reissue({ refreshToken });
      await persistTokens(tokens);
      return tokens.accessToken;
    } catch (error) {
      if (error instanceof ApiError) {
        // 서버가 거절했다(만료·폐기된 refresh 토큰, 탈퇴 계정 등) — 이 세션은 더 이어갈 수 없다.
        await clearLocalTokens();
      }
      // 네트워크 오류는 서버가 거절한 게 아니므로 로그아웃시키지 않는다(오프라인에서 앱을 열 때 등).
      return null;
    }
  };

  const refreshSession = () => {
    if (!refreshInFlight.current) {
      refreshInFlight.current = reissueOnce().finally(() => {
        refreshInFlight.current = null;
      });
    }
    return refreshInFlight.current;
  };

  return (
    <SessionContext.Provider
      value={{ accessToken, isLoading, signIn, signUpAndSignIn, signOut, refreshSession }}>
      {children}
    </SessionContext.Provider>
  );
}
