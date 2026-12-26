import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AlertCircle, BellRing, Loader2, MessageSquare, PackageCheck, ShieldCheck } from 'lucide-react';
import { BrandPanel } from './components/BrandPanel';
import { PortalShell } from './components/PortalShell';
import { auth, googleProvider } from './lib/firebase';
import { ensureUserProfile } from './services/firebasePortal';
import type { AuthUser } from './types/auth';

function mapAuthError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'پنجره ورود گوگل بسته شد. لطفاً دوباره تلاش کنید.';
  }
  if (code === 'auth/popup-blocked') {
    return 'مرورگر پنجره بازشو را مسدود کرد. اجازه باز شدن پنجره را بدهید.';
  }
  if (code === 'auth/network-request-failed') {
    return 'خطا در اتصال به گوگل. وضعیت اینترنت یا VPN را بررسی کنید.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'این دامنه هنوز در تنظیمات Firebase مجاز نشده است.';
  }
  return 'ورود با حساب گوگل انجام نشد. لطفاً دوباره تلاش کنید.';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(firebaseUser);
        setUser(profile);
        setError(null);
      } catch {
        setError('دریافت اطلاعات حساب کاربری با مشکل روبه‌رو شد.');
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  async function handleGoogleSignIn() {
    setError(null);
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const profile = await ensureUserProfile(result.user);
      setUser(profile);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOut(auth);
      setUser(null);
      setError(null);
    } finally {
      setLoggingOut(false);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] text-[#0f172a]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-[#1d4ed8]" aria-hidden="true" />
          <span className="text-sm text-slate-600">در حال آماده‌سازی سامانه...</span>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <PortalShell
        user={user}
        loggingOut={loggingOut}
        onLogout={handleLogout}
      />
    );
  }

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
          <div className="rounded-2xl border border-slate-200/90 bg-white p-7 sm:p-9 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_rgba(15,23,42,0.04)] space-y-6">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                ورود به تیم ای تی اکس
              </h1>
              <p className="text-sm text-slate-500 leading-6">
                با حساب گوگل وارد شوید تا سفارش‌های بات، سایت، اپلیکیشن و طراحی و تدوین خود را ثبت و پیگیری کنید.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs text-slate-700 leading-5">
              <div className="flex items-start gap-2.5">
                <PackageCheck className="mt-0.5 h-4 w-4 text-[#1d4ed8] shrink-0" aria-hidden="true" />
                <span>ثبت سفارش با نوع پروژه، قیمت و مدت زمان</span>
              </div>
              <div className="flex items-start gap-2.5">
                <MessageSquare className="mt-0.5 h-4 w-4 text-[#1d4ed8] shrink-0" aria-hidden="true" />
                <span>گفتگوی مستقیم با تیم همراه با وضعیت سین شد</span>
              </div>
              <div className="flex items-start gap-2.5">
                <BellRing className="mt-0.5 h-4 w-4 text-[#1d4ed8] shrink-0" aria-hidden="true" />
                <span>اعلان لحظه‌ای تغییر وضعیت سفارش و پیام جدید</span>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="flex h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#0f172a] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1e293b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8] disabled:opacity-60 whitespace-nowrap"
            >
              {signingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>در حال اتصال به گوگل...</span>
                </>
              ) : (
                <>
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M2.2 7.3l3.2 2.4C6.3 7.6 8.9 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 8 2.2 4.5 4.3 2.2 7.3z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-3.8 0-5.1-2.5-5.3-3.5l-3.2 2.5c2 3.1 5.1 4.9 8.5 4.9z"
                    />
                    <path
                      fill="#4285F4"
                      d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.5h5.4c-.3 1.2-1.1 2.2-2.1 2.8l3 2.5c1.8-1.7 3.1-4.1 3.1-7.2z"
                    />
                  </svg>
                  <span>ورود با حساب گوگل</span>
                </>
              )}
            </button>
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
