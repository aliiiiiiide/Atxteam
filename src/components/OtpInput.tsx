import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { sanitizeOtpCode, toEnglishDigits } from '../utils/authLogic';

interface OtpInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  hasError?: boolean;
}

const DIGIT_COUNT = 6;

export function OtpInput({ value, onChange, disabled, hasError }: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: DIGIT_COUNT }, (_, idx) => value[idx] ?? '');

  function focusIndex(index: number) {
    const clamped = Math.max(0, Math.min(DIGIT_COUNT - 1, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  }

  function handleChange(index: number, raw: string) {
    const cleaned = toEnglishDigits(raw).replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    if (cleaned.length > 1) {
      const merged = sanitizeOtpCode(cleaned);
      onChange(merged);
      focusIndex(Math.min(merged.length, DIGIT_COUNT - 1));
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    const joined = next.join('');
    onChange(joined);
    if (index < DIGIT_COUNT - 1) {
      focusIndex(index + 1);
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        event.preventDefault();
        const next = [...digits];
        next[index - 1] = '';
        onChange(next.join(''));
        focusIndex(index - 1);
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === 'ArrowRight' && index < DIGIT_COUNT - 1) {
      event.preventDefault();
      focusIndex(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = sanitizeOtpCode(event.clipboardData.getData('text'));
    if (!pasted) {
      return;
    }
    onChange(pasted);
    focusIndex(Math.min(pasted.length, DIGIT_COUNT - 1));
  }

  return (
    <div dir="ltr" className="grid grid-cols-6 gap-2.5" role="group" aria-label="کد تایید ۶ رقمی">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          disabled={disabled}
          aria-label={`رقم ${index + 1} کد تایید`}
          value={digit}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          className={`h-13 w-full rounded-xl border text-center font-mono text-xl font-semibold tabular-nums transition-all duration-150 focus:outline-none focus:ring-2 disabled:opacity-50 ${
            hasError
              ? 'border-red-300 bg-red-50/50 text-red-900 focus:border-red-500 focus:ring-red-500/20'
              : digit
                ? 'border-[#1d4ed8]/60 bg-[#eff6ff]/40 text-slate-900 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]/20'
                : 'border-slate-200 bg-slate-50/60 text-slate-900 hover:border-slate-300 focus:border-[#1d4ed8] focus:bg-white focus:ring-[#1d4ed8]/20'
          }`}
        />
      ))}
    </div>
  );
}
