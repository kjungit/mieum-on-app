import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import { login, signUp } from '@/lib/api/auth';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/lib/secure-storage';

const ACCESS_TOKEN_KEY = 'mieumon_access_token';
const REFRESH_TOKEN_KEY = 'mieumon_refresh_token';

interface SessionContextValue {
  accessToken: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUpAndSignIn: (email: string, password: string, nickname: string) => Promise<void>;
  signOut: () => void;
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

  const signIn = async (email: string, password: string) => {
    const tokens = await login({ email, password });
    await persistTokens(tokens);
  };

  const signUpAndSignIn = async (email: string, password: string, nickname: string) => {
    await signUp({ email, password, nickname });
    // 가입 API는 토큰을 내려주지 않으므로, 가입 직후 자동으로 로그인한다.
    await signIn(email, password);
  };

  const signOut = () => {
    setAccessToken(null);
    // 서버에 별도 로그아웃/토큰 무효화 API가 없어(백엔드 미구현), 로컬 토큰 삭제만 수행한다.
    void deleteSecureItem(ACCESS_TOKEN_KEY);
    void deleteSecureItem(REFRESH_TOKEN_KEY);
  };

  return (
    <SessionContext.Provider value={{ accessToken, isLoading, signIn, signUpAndSignIn, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}
