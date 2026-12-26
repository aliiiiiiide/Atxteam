import { type FormEvent } from 'react';
import { AlertCircle, ArrowRight, Loader2, MailCheck, RotateCw } from 'lucide-react';
import { OtpInput } from './OtpInput';
import { formatCountdown } from '../utils/authLogic';

interface OtpStepProps {
  email: string;
  code: string;
  previewCode: string | null;
  secondsLeft: number;
  error: string | null;
  loading: boolean;
  resending: boolean;
  onCodeChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onResend: () => void;
  onChangeEmail: () => void;
}

export function OtpStep({
  email,
  code,
  previewCode,
  secondsLeft,
  error,
  loading,
  resending,
  onCodeChange,
  onSubmit,
  onResend,
  onChangeEmail,
}: OtpStepProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-5 panel-enter" noValidate>
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-slate-600 min-w-0 truncate">
          <span>کد ارسال‌شده به </span>
          <span dir="ltr" className="inline-block font-mono font-semibold text-slate-900">
            {email}
          </span>
        </div>
        <button
          type="button"
          onClick={onChangeEmail}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#1d4ed8] hover:text-[#1e40af] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>تغییر ایمیل</span>
        </button>
      </div>

      {previewCode && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
            <MailCheck className="h-4 w-4 shrink-0 text-[#1d4ed8]" aria-hidden="true" />
            <span>کد ایمیل:</span>
            <span
              dir="ltr"
              data-testid="email-preview-code"
              className="font-mono text-sm font-semibold tracking-widest text-slate-900 tabular-nums"
            >
              {previewCode}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onCodeChange(previewCode)}
            className="text-xs font-medium text-[#1d4ed8] hover:text-[#1e40af] transition-colors whitespace-nowrap shrink-0"
          >
            درج کد
          </button>
        </div>
      )}

      <OtpInput
        value={code}
        onChange={onCodeChange}
        disabled={loading}
        hasError={Boolean(error)}
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm leading-6 text-red-800"
        >
          <AlertCircle className="mt-1 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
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
            <span>در حال بررسی کد...</span>
          </>
        ) : (
          <span>تایید و ادامه</span>
        )}
      </button>

      <div className="flex items-center justify-between pt-1 text-xs">
        <span className="text-slate-500">ایمیل را دریافت نکردید؟</span>
        {secondsLeft > 0 ? (
          <span className="font-mono font-medium text-slate-700 tabular-nums" dir="ltr">
            {formatCountdown(secondsLeft)}
          </span>
        ) : (
          <button
            type="button"
            onClick={onResend}
            disabled={resending}
            className="inline-flex items-center gap-1.5 font-medium text-[#1d4ed8] hover:text-[#1e40af] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>ارسال مجدد کد</span>
          </button>
        )}
      </div>
    </form>
  );
}
