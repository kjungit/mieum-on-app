import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { ApiError, login, logout, reissue, signUp } from '@/lib/api/auth';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/lib/secure-storage';

const ACCESS_TOKEN_KEY = 'mieumon_access_token';
const REFRESH_TOKEN_KEY = 'mieumon_refresh_token';

// 재발급 요청을 서버가 "이 세션은 끝났다"고 거절한 경우 — 만료·폐기된 refresh 토큰(401), 탈퇴 계정(403),
// 사라진 계정(404). 5xx·429 같은 일시적 장애는 refresh 토큰이 멀쩡하므로 로그아웃 사유가 아니다.
const SESSION_REJECTED_STATUSES = new Set([401, 403, 404]);

interface SessionContextValue {
  accessToken: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUpAndSignIn: (email: string, password: string, nickname: string, birthDate: string) => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * 저장된 refresh 토큰으로 access 토큰을 다시 받는다. 성공하면 새 access 토큰을, 세션을 이어갈 수 없으면
   * (refresh 토큰 없음/만료/폐기, 탈퇴 계정) 로그아웃한 뒤 null을 돌려준다.
   */
  refreshSession: () => Promise<string | null>;
  /** 웹이 서버에서 받은 새 토큰 쌍(비밀번호 변경 등)으로 세션을 교체한다. */
  adoptTokens: (tokens: { accessToken: string; refreshToken: string }) => Promise<void>;
}

/** 가입은 됐는데 직후 자동 로그인만 실패한 경우. 다시 가입을 누르면 이메일 중복이라 화면이 로그인으로 보내야 한다. */
export class SignUpCompletedButSignInFailed extends Error {
  constructor(cause: unknown) {
    super('가입은 완료됐어요. 로그인해주세요.', { cause });
    this.name = 'SignUpCompletedButSignInFailed';
  }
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
  // 로그인·로그아웃할 때마다 올린다. 재발급이 끝났을 때 세대가 바뀌어 있으면(그 사이 로그아웃 등) 결과를
  // 버린다 — 그러지 않으면 로그아웃 직후 늦게 도착한 재발급 응답이 새 토큰을 저장해 다시 로그인된다.
  const sessionGeneration = useRef(0);
  // 지금 유효한 access 토큰. 저장소 쓰기(비동기)가 끝나기 전에도 바로 바뀐 값을 읽을 수 있도록 state와 별도로
  // 동기적으로 갱신한다 — 세대가 바뀌어 버려지는 재발급이 "그 사이 들어온 새 세션의 토큰"을 돌려줄 때 쓴다.
  const currentAccessToken = useRef<string | null>(null);

  useEffect(() => {
    getSecureItem(ACCESS_TOKEN_KEY)
      .then((token) => {
        currentAccessToken.current = token;
        setAccessToken(token);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const persistTokens = async (tokens: { accessToken: string; refreshToken: string }) => {
    currentAccessToken.current = tokens.accessToken;
    await Promise.all([
      setSecureItem(ACCESS_TOKEN_KEY, tokens.accessToken),
      setSecureItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
    ]);
    setAccessToken(tokens.accessToken);
  };

  const clearLocalTokens = async () => {
    currentAccessToken.current = null;
    setAccessToken(null);
    await Promise.all([deleteSecureItem(ACCESS_TOKEN_KEY), deleteSecureItem(REFRESH_TOKEN_KEY)]);
  };

  const signIn = async (email: string, password: string) => {
    sessionGeneration.current += 1;
    const tokens = await login({ email, password });
    await persistTokens(tokens);
  };

  const adoptTokens = async (tokens: { accessToken: string; refreshToken: string }) => {
    // 서버가 이 토큰을 발급하면서 기존 refresh 토큰을 전부 폐기했다. 진행 중이던 재발급이 옛 토큰으로 늦게
    // 끝나 새 토큰을 덮어쓰지 않도록 세대를 올린다.
    sessionGeneration.current += 1;
    await persistTokens(tokens);
  };

  const signUpAndSignIn = async (email: string, password: string, nickname: string, birthDate: string) => {
    await signUp({ email, password, nickname, birthDate });
    // 가입 API는 토큰을 내려주지 않으므로, 가입 직후 자동으로 로그인한다.
    try {
      await signIn(email, password);
    } catch (error) {
      throw new SignUpCompletedButSignInFailed(error);
    }
  };

  const signOut = async () => {
    sessionGeneration.current += 1;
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
    const generation = sessionGeneration.current;
    const refreshToken = await getSecureItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      await clearLocalTokens();
      return null;
    }
    try {
      const tokens = await reissue({ refreshToken });
      if (generation !== sessionGeneration.current) {
        // 재발급 중에 세션이 바뀌었다(로그아웃, 다른 계정 로그인, 웹이 넘긴 새 토큰 쌍). 이 결과는 저장하지 않고,
        // 서버가 방금 회전시켜 준 refresh 토큰도 폐기해 살아 있는 토큰이 남지 않게 한다. 기다리던 요청들에는
        // 새 세션의 토큰을 돌려준다 — 로그아웃했다면 null이다.
        await logout({ refreshToken: tokens.refreshToken }).catch(() => undefined);
        return currentAccessToken.current;
      }
      await persistTokens(tokens);
      return tokens.accessToken;
    } catch (error) {
      if (
        error instanceof ApiError &&
        SESSION_REJECTED_STATUSES.has(error.status) &&
        generation === sessionGeneration.current
      ) {
        await clearLocalTokens();
      }
      if (generation !== sessionGeneration.current) {
        // 재발급 중에 세션이 바뀌었다. 비밀번호 변경(adoptTokens)으로 옛 refresh 토큰이 서버에서 폐기돼 이 재발급이
        // 거절된 경우가 대표적이다 — 실패가 아니라, 이 재발급을 기다리던 요청들이 새 세션의 토큰으로 재시도하면 된다.
        // 로그아웃한 경우라면 null이다.
        return currentAccessToken.current;
      }
      // 네트워크 오류나 서버 일시 장애는 로그아웃시키지 않는다. 토큰을 그대로 두므로 웹의 다음 요청이 다시
      // 401을 받으면 재발급을 또 시도하고, 연결이 돌아오면 그때 성공한다.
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
      value={{ accessToken, isLoading, signIn, signUpAndSignIn, signOut, refreshSession, adoptTokens }}>
      {children}
    </SessionContext.Provider>
  );
}
