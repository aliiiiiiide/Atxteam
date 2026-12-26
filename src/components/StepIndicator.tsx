import type { RegisterStep } from '../types/auth';

interface StepIndicatorProps {
  currentStep: RegisterStep;
}

const STEPS: { key: RegisterStep; label: string }[] = [
  { key: 'email', label: 'ایمیل' },
  { key: 'otp', label: 'کد تایید' },
  { key: 'profile', label: 'تکمیل حساب' },
];

export function StepIndicator({ currentStep }: StepIndicatorProps) {
  const activeIndex = STEPS.findIndex((step) => step.key === currentStep);

  return (
    <div className="mb-7" aria-label="مراحل ثبت نام">
      <div className="grid grid-cols-3 gap-2">
        {STEPS.map((step, index) => {
          const isCompleted = index < activeIndex;
          const isActive = index === activeIndex;
          return (
            <div key={step.key} className="space-y-2">
              <div
                className={`h-1 w-full rounded-full transition-colors duration-200 ${
                  isCompleted || isActive ? 'bg-[#1d4ed8]' : 'bg-slate-200'
                }`}
              />
              <span
                className={`block text-xs whitespace-nowrap transition-colors ${
                  isActive
                    ? 'font-semibold text-[#1d4ed8]'
                    : isCompleted
                      ? 'font-medium text-slate-700'
                      : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
