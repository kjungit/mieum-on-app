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

  constructor(body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = body.status;
    this.code = body.code;
    this.errors = body.errors;
  }
}

async function authFetch<T>(path: string, body: unknown): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL이 설정되지 않았습니다.');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const rawText = await response.text();
  const parsed = rawText ? JSON.parse(rawText) : null;

  if (!response.ok) {
    throw new ApiError(parsed as ApiErrorBody);
  }

  return (parsed as ApiSuccessBody<T>).data;
}

export interface SignUpRequest {
  email: string;
  password: string;
  nickname: string;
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
