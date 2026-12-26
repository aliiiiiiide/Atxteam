export type AuthMode = 'register' | 'login';

export type RegisterStep = 'email' | 'otp' | 'profile';

export type UserRole = 'admin' | 'member';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
}

export interface RequestOtpResponse {
  alreadyRegistered: boolean;
  email: string;
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
  deliveryMode?: 'email' | 'preview';
  previewCode?: string;
}

export interface VerifyOtpResponse {
  verificationToken: string;
  email: string;
}

export interface AuthSessionResponse {
  token: string;
  user: AuthUser;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3;
  label: string;
}
