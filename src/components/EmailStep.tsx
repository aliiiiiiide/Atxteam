import { type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Loader2, Mail } from 'lucide-react';

interface EmailStepProps {
  email: string;
  onEmailChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  error: string | null;
  loading: boolean;
}

export function EmailStep({
  email,
  onEmailChange,
  onSubmit,
  error,
  loading,
}: EmailStepProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-5 panel-enter" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="register-email" className="block text-sm font-medium text-slate-800">
          ایمیل
        </label>
        <div className="relative">
          <input
            id="register-email"
            name="email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            disabled={loading}
            className={`h-12 w-full rounded-xl border bg-slate-50/60 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:bg-white focus:outline-none focus:ring-2 disabled:opacity-60 ${
              error
                ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
                : 'border-slate-200 hover:border-slate-300 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]/20'
            }`}
          />
          <Mail
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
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
            <span>در حال ارسال کد...</span>
          </>
        ) : (
          <>
            <span>ارسال کد به ایمیل</span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
