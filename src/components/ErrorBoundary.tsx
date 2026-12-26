import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    isQuotaError: false,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const quota = error.message.toLowerCase().includes('quota exceeded');
    return {
      hasError: true,
      isQuotaError: quota,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application boundary caught error:', error.message, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4 text-[#0f172a]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_rgba(15,23,42,0.04)] space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <AlertTriangle className="h-6 w-6" strokeWidth={1.8} />
            </div>
            <h1 className="text-lg font-bold text-slate-900">
              {this.state.isQuotaError ? 'سهمیه روزانه دیتابیس پر شده است' : 'خطا در ارتباط با سامانه'}
            </h1>
            <p className="text-sm text-slate-600 leading-6">
              {this.state.isQuotaError
                ? 'سهمیه رایگان امروز دیتابیس به پایان رسیده است و فردا دوباره بازنشانی می‌شود.'
                : 'ارتباط با سرور یا دیتابیس با مشکل روبه‌رو شد. اتصال اینترنت یا VPN را بررسی و دوباره تلاش کنید.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1e40af]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>تلاش مجدد</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
