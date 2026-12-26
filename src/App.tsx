import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { BrandPanel } from './components/BrandPanel';
import { EmailStep } from './components/EmailStep';
import { LoginStep } from './components/LoginStep';
import { OtpStep } from './components/OtpStep';
import { PortalShell } from './components/PortalShell';
import { ProfileStep } from './components/ProfileStep';
import { StepIndicator } from './components/StepIndicator';
import {
  ApiError,
  completeRegistration,
  loginWithPassword,
  logoutSession,
  requestOtp,
  verifyOtp,
} from './services/authApi';
import type { AuthMode, AuthUser, RegisterStep } from './types/auth';
import {
  normalizeEmail,
  sanitizeOtpCode,
  validateFullName,
  validatePasswordPair,
} from './utils/authLogic';

export default function App() {
  const [mode, setMode] = useState<AuthMode>('register');
  const [registerStep, setRegisterStep] = useState<RegisterStep>('email');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (registerStep !== 'otp' || secondsLeft <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [registerStep, secondsLeft]);

  function switchMode(nextMode: AuthMode) {
    if (nextMode === mode && registerStep === 'email') {
      return;
    }
    setMode(nextMode);
    setRegisterStep('email');
    setError(null);
    setNotice(null);
    setOtpCode('');
    setPreviewCode(null);
    setVerificationToken(null);
    setSecondsLeft(0);
    if (nextMode === 'register') {
      setLoginPassword('');
    }
  }

  async function handleRequestOtp(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const normalized = normalizeEmail(email);
    if (!normalized) {
      setError('آدرس ایمیل معتبر وارد کنید.');
      return;
    }

    setLoading(true);
    try {
      const result = await requestOtp(normalized);
      setEmail(result.email);
      if (result.alreadyRegistered) {
        setMode('login');
        setLoginPassword('');
        setNotice('این ایمیل قبلاً ثبت نام شده است. با رمز عبور وارد شوید.');
        return;
      }
      setOtpCode('');
      setPreviewCode(result.previewCode ?? null);
      setSecondsLeft(result.resendAfterSeconds ?? 60);
      setRegisterStep('otp');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('خطا در برقراری ارتباط با سرور.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setError(null);
    setResending(true);
    try {
      const result = await requestOtp(email);
      if (result.alreadyRegistered) {
        setMode('login');
        setRegisterStep('email');
        setNotice('این ایمیل قبلاً ثبت نام شده است. با رمز عبور وارد شوید.');
        return;
      }
      setOtpCode('');
      setPreviewCode(result.previewCode ?? null);
      setSecondsLeft(result.resendAfterSeconds ?? 60);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.retryAfterSeconds) {
          setSecondsLeft(err.retryAfterSeconds);
        }
      } else {
        setError('ارسال مجدد کد انجام نشد.');
      }
    } finally {
      setResending(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const sanitized = sanitizeOtpCode(otpCode);
    if (sanitized.length !== 6) {
      setError('کد تایید ۶ رقمی را کامل وارد کنید.');
      return;
    }

    setLoading(true);
    try {
      const result = await verifyOtp(email, sanitized);
      setVerificationToken(result.verificationToken);
      setPreviewCode(null);
      setRegisterStep('profile');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('کد وارد شده اشتباه است. لطفاً دوباره بررسی و تلاش کنید.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteRegistration(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const nameError = validateFullName(fullName);
    if (nameError) {
      setError(nameError);
      return;
    }

    const passwordError = validatePasswordPair(password, confirmPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (!verificationToken) {
      setError('اعتبارسنجی ایمیل منقضی شده است.');
      setRegisterStep('email');
      return;
    }

    setLoading(true);
    try {
      const session = await completeRegistration(verificationToken, fullName.trim(), password);
      setSessionToken(session.token);
      setUser(session.user);
      setVerificationToken(null);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.status === 401) {
          setRegisterStep('email');
        }
      } else {
        setError('ثبت نام انجام نشد. دوباره تلاش کنید.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const normalized = normalizeEmail(email);
    if (!normalized) {
      setError('آدرس ایمیل معتبر وارد کنید.');
      return;
    }
    if (!loginPassword) {
      setError('رمز عبور را وارد کنید.');
      return;
    }

    setLoading(true);
    try {
      const session = await loginWithPassword(normalized, loginPassword);
      setSessionToken(session.token);
      setUser(session.user);
      setLoginPassword('');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('ورود انجام نشد. دوباره تلاش کنید.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      if (sessionToken) {
        await logoutSession(sessionToken);
      }
    } finally {
      setSessionToken(null);
      setUser(null);
      setMode('login');
      setRegisterStep('email');
      setOtpCode('');
      setPreviewCode(null);
      setFullName('');
      setPassword('');
      setConfirmPassword('');
      setLoginPassword('');
      setError(null);
      setNotice(null);
      setLoggingOut(false);
    }
  }

  if (user && sessionToken) {
    return (
      <PortalShell
        token={sessionToken}
        user={user}
        loggingOut={loggingOut}
        onLogout={handleLogout}
      />
    );
  }

  const cardHeading = mode === 'login'
    ? 'ورود به حساب'
    : registerStep === 'email'
      ? 'ثبت نام در تیم ای تی اکس'
      : registerStep === 'otp'
        ? 'تایید ایمیل'
        : 'تکمیل اطلاعات کاربری';

  const cardSubheading = mode === 'login'
    ? 'ایمیل و رمز عبور خود را وارد کنید.'
    : registerStep === 'email'
      ? 'برای دریافت کد تایید ایمیل خود را وارد کنید.'
      : registerStep === 'otp'
        ? 'کد ۶ رقمی ارسال‌شده به ایمیل را وارد کنید.'
        : 'نام و رمز عبور اختصاصی خود را مشخص کنید.';

  const showModeSwitch = mode === 'login' || registerStep === 'email';

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f5f6f8] text-[#0f172a]">
      <main className="lg:col-span-7 flex flex-col justify-between min-h-screen px-5 py-6 sm:px-10 sm:py-8">
        <header className="flex items-center justify-between min-h-[24px]">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f172a] text-white">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              تیم ای تی اکس
            </span>
          </div>
        </header>

        <section className="mx-auto my-auto w-full max-w-[440px] py-10">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-7 sm:p-9 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_rgba(15,23,42,0.04)]">
            <div className="mb-6 space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                {cardHeading}
              </h1>
              <p className="text-sm text-slate-500">
                {cardSubheading}
              </p>
            </div>

            {showModeSwitch && (
              <div
                role="tablist"
                aria-label="حالت ورود یا ثبت نام"
                className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`h-10 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ثبت نام
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`h-10 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ورود
                </button>
              </div>
            )}

            {mode === 'register' && (
              <StepIndicator currentStep={registerStep} />
            )}

            {mode === 'register' && registerStep === 'email' && (
              <EmailStep
                email={email}
                onEmailChange={(value) => {
                  setEmail(value);
                  if (error) {
                    setError(null);
                  }
                }}
                onSubmit={handleRequestOtp}
                error={error}
                loading={loading}
              />
            )}

            {mode === 'register' && registerStep === 'otp' && (
              <OtpStep
                email={email}
                code={otpCode}
                previewCode={previewCode}
                secondsLeft={secondsLeft}
                error={error}
                loading={loading}
                resending={resending}
                onCodeChange={(value) => {
                  setOtpCode(value);
                  if (error) {
                    setError(null);
                  }
                }}
                onSubmit={handleVerifyOtp}
                onResend={handleResendOtp}
                onChangeEmail={() => {
                  setRegisterStep('email');
                  setOtpCode('');
                  setPreviewCode(null);
                  setError(null);
                }}
              />
            )}

            {mode === 'register' && registerStep === 'profile' && (
              <ProfileStep
                fullName={fullName}
                password={password}
                confirmPassword={confirmPassword}
                error={error}
                loading={loading}
                onFullNameChange={(value) => {
                  setFullName(value);
                  if (error) {
                    setError(null);
                  }
                }}
                onPasswordChange={(value) => {
                  setPassword(value);
                  if (error) {
                    setError(null);
                  }
                }}
                onConfirmPasswordChange={(value) => {
                  setConfirmPassword(value);
                  if (error) {
                    setError(null);
                  }
                }}
                onSubmit={handleCompleteRegistration}
              />
            )}

            {mode === 'login' && (
              <LoginStep
                email={email}
                password={loginPassword}
                notice={notice}
                error={error}
                loading={loading}
                onEmailChange={(value) => {
                  setEmail(value);
                  if (error) {
                    setError(null);
                  }
                }}
                onPasswordChange={(value) => {
                  setLoginPassword(value);
                  if (error) {
                    setError(null);
                  }
                }}
                onSubmit={handleLogin}
              />
            )}
          </div>
        </section>

        <footer className="flex items-center justify-center lg:justify-start text-xs text-slate-400">
          <span>© ۱۴۰۵ تیم ای تی اکس</span>
        </footer>
      </main>

      <BrandPanel />
    </div>
  );
}
