// mieum-on-server(global.common.ApiResponse / global.exception.ErrorResponse)의 응답 규약에 맞춘 타입.
const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

interface ApiSuccessBody<T> {
  success: true;
  data: T;
}

export interface ApiValidationError {
  field: string;
  value: string;
  reason: string;
}

export interface ApiErrorBody {
  status: number;
  code: string;
  message: string;
  errors: ApiValidationError[];
  timestamp: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: ApiValidationError[];

  // 서버의 ErrorResponse가 아닌 바디(게이트웨이 HTML, Spring 기본 /error JSON, 빈 응답)도 들어올 수 있다 — 필드가
  // 없어도 화면이 빈 메시지를 띄우거나 errors.map에서 터지지 않게 기본값을 둔다.
  constructor(body: Partial<ApiErrorBody> | null, fallbackStatus = 0) {
    super(body?.message || '요청에 실패했어요. 잠시 후 다시 시도해주세요.');
    this.name = 'ApiError';
    this.status = body?.status ?? fallbackStatus;
    this.code = body?.code ?? 'UNKNOWN';
    this.errors = Array.isArray(body?.errors) ? body.errors : [];
  }
}

// 느린 네트워크에서 fetch가 응답 없이 멈추면 로그인·가입 버튼이 로딩 상태로 영영 남는다.
const REQUEST_TIMEOUT_MS = 15_000;

async function authFetch<T>(path: string, body: unknown): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL이 설정되지 않았습니다.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError({ message: '네트워크가 느려요. 잠시 후 다시 시도해주세요.' }, 0);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null; // JSON이 아닌 바디(게이트웨이 오류 페이지 등)
  }

  if (!response.ok) {
    throw new ApiError(parsed as Partial<ApiErrorBody> | null, response.status);
  }

  return (parsed as ApiSuccessBody<T>).data;
}

export interface SignUpRequest {
  email: string;
  password: string;
  nickname: string;
  // YYYY-MM-DD. 서버가 본인 프로필을 만들고 만 14세 미만 가입을 막는 데 쓴다.
  birthDate: string;
}

export interface SignUpResponse {
  id: number;
  email: string;
  nickname: string;
}

export function signUp(request: SignUpRequest): Promise<SignUpResponse> {
  return authFetch<SignUpResponse>('/api/auth/signup', request);
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
}

export function login(request: LoginRequest): Promise<TokenResponse> {
  return authFetch<TokenResponse>('/api/auth/login', request);
}

export interface TokenRefreshRequest {
  refreshToken: string;
}

// 서버는 재발급할 때 refresh 토큰을 회전시킨다 — 쓰던 토큰은 즉시 폐기되므로 반드시 응답의 새 토큰으로 교체해야 한다.
export function reissue(request: TokenRefreshRequest): Promise<TokenResponse> {
  return authFetch<TokenResponse>('/api/auth/reissue', request);
}

// 서버 저장소에서 refresh 토큰을 지운다. 이미 없는 토큰이어도 성공한다(멱등).
export function logout(request: TokenRefreshRequest): Promise<void> {
  return authFetch<void>('/api/auth/logout', request);
}
