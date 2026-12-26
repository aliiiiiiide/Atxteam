import type {
  AuthSessionResponse,
  AuthUser,
  RequestOtpResponse,
  VerifyOtpResponse,
} from '../types/auth';

export class ApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function parseApiResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data?.error === 'string'
      ? data.error
      : 'خطا در ارتباط با سرور رخ داد.';
    throw new ApiError(message, response.status, data?.retryAfterSeconds);
  }
  return data as T;
}

export async function requestOtp(email: string): Promise<RequestOtpResponse> {
  const response = await fetch('/api/auth/request-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return parseApiResponse<RequestOtpResponse>(response);
}

export async function verifyOtp(email: string, code: string): Promise<VerifyOtpResponse> {
  const response = await fetch('/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  return parseApiResponse<VerifyOtpResponse>(response);
}

export async function completeRegistration(
  verificationToken: string,
  fullName: string,
  password: string,
): Promise<AuthSessionResponse> {
  const response = await fetch('/api/auth/complete-registration', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verificationToken, fullName, password }),
  });
  return parseApiResponse<AuthSessionResponse>(response);
}

export async function loginWithPassword(
  email: string,
  password: string,
): Promise<AuthSessionResponse> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseApiResponse<AuthSessionResponse>(response);
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  const response = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseApiResponse<{ user: AuthUser }>(response);
  return data.user;
}

export async function logoutSession(token: string): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}
