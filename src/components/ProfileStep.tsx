import { useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import { evaluatePasswordStrength } from '../utils/authLogic';

interface ProfileStepProps {
  fullName: string;
  password: string;
  confirmPassword: string;
  error: string | null;
  loading: boolean;
  onFullNameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function ProfileStep({
  fullName,
  password,
  confirmPassword,
  error,
  loading,
  onFullNameChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
}: ProfileStepProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const strength = evaluatePasswordStrength(password);

  const barColors: Record<number, string> = {
    1: 'bg-red-500',
    2: 'bg-amber-500',
    3: 'bg-emerald-600',
  };

  const labelColors: Record<number, string> = {
    1: 'text-red-700',
    2: 'text-amber-700',
    3: 'text-emerald-700',
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4 panel-enter" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="profile-name" className="block text-sm font-medium text-slate-800">
          نام و نام خانوادگی
        </label>
        <div className="relative">
          <input
            id="profile-name"
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="مثلاً آرش رضایی"
            value={fullName}
            onChange={(event) => onFullNameChange(event.target.value)}
            disabled={loading}
            className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-4 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
          />
          <User
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="profile-password" className="block text-sm font-medium text-slate-800">
            رمز عبور
          </label>
          {strength.score > 0 && (
            <span className={`text-xs font-medium ${labelColors[strength.score]}`}>
              {strength.label}
            </span>
          )}
        </div>
        <div className="relative">
          <input
            id="profile-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            dir="ltr"
            autoComplete="new-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            disabled={loading}
            className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
          />
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {strength.score > 0 && (
          <div className="grid grid-cols-3 gap-1.5 pt-1" aria-hidden="true">
            {[1, 2, 3].map((level) => (
              <div
                key={level}
                className={`h-1 rounded-full transition-colors duration-200 ${
                  strength.score >= level ? barColors[strength.score] : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="profile-confirm-password" className="block text-sm font-medium text-slate-800">
          تکرار رمز عبور
        </label>
        <div className="relative">
          <input
            id="profile-confirm-password"
            name="confirmPassword"
            type={showConfirm ? 'text' : 'password'}
            dir="ltr"
            autoComplete="new-password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(event) => onConfirmPasswordChange(event.target.value)}
            disabled={loading}
            className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
          />
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-label={showConfirm ? 'مخفی کردن تکرار رمز عبور' : 'نمایش تکرار رمز عبور'}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
          >
            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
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
        type="submit"
        disabled={loading}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1e40af] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>در حال ثبت اطلاعات...</span>
          </>
        ) : (
          <span>تایید و ساخت حساب</span>
        )}
      </button>
    </form>
  );
}
