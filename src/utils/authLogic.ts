import type { PasswordStrength } from '../types/auth';
import type { OrderStatus, ServiceDefinition, ServiceType } from '../types/portal';

export const SERVICE_DEFINITIONS: ServiceDefinition[] = [
  {
    id: 'bot',
    title: 'سفارش بات',
    subtitle: 'تلگرام، دیسکورد، فروشگاهی و اتوماسیون',
    promptLabel: 'لطفاً نوع بات خود را وارد کنید',
    promptPlaceholder: 'مثلاً بات تلگرام فروشگاهی یا بات پشتیبانی',
    detailsPlaceholder: 'امکانات دقیق، دستورات، اتصال به درگاه یا پنل مدیریت را بنویسید',
    durationPlaceholder: 'مثلاً ۷ روز',
  },
  {
    id: 'website',
    title: 'سفارش سایت',
    subtitle: 'شرکتی، فروشگاهی، شخصی و اختصاصی',
    promptLabel: 'لطفاً نوع سایت خود را وارد کنید',
    promptPlaceholder: 'مثلاً سایت فروشگاهی یا سایت شرکتی',
    detailsPlaceholder: 'تعداد صفحات، طراحی اختصاصی، امکانات مورد نیاز و نمونه‌های مشابه را بنویسید',
    durationPlaceholder: 'مثلاً ۱۴ روز',
  },
  {
    id: 'app',
    title: 'سفارش اپلیکیشن',
    subtitle: 'اندروید، iOS، وب‌اپ و دسکتاپ',
    promptLabel: 'لطفاً نوع اپلیکیشن خود را وارد کنید',
    promptPlaceholder: 'مثلاً اپلیکیشن اندروید فروشگاهی یا وب‌اپ رزرو',
    detailsPlaceholder: 'پلتفرم‌های هدف، قابلیت‌های اصلی، احراز هویت و پنل ادمین را بنویسید',
    durationPlaceholder: 'مثلاً ۳۰ روز',
  },
  {
    id: 'media',
    title: 'سفارش طراحی بنر، تدوین و انیمیشن',
    subtitle: 'گرافیک تبلیغاتی، تدوین ویدیو و موشن',
    promptLabel: 'لطفاً نوع طراحی، تدوین یا انیمیشن را وارد کنید',
    promptPlaceholder: 'مثلاً بنر تبلیغاتی، تدوین ریلز یا انیمیشن لوگو',
    detailsPlaceholder: 'ابعاد، مدت زمان ویدیو، سبک رنگ‌بندی و هدف محتوا را دقیق بنویسید',
    durationPlaceholder: 'مثلاً ۳ روز',
  },
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'در انتظار بررسی',
  in_progress: 'در حال انجام',
  completed: 'تکمیل شده',
  cancelled: 'لغو شده',
};

export function getServiceDefinition(serviceType: ServiceType): ServiceDefinition {
  const found = SERVICE_DEFINITIONS.find((item) => item.id === serviceType);
  return found ?? SERVICE_DEFINITIONS[0];
}

export function getServiceTitle(serviceType: ServiceType): string {
  return getServiceDefinition(serviceType).title;
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

export function normalizeEmail(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.length < 5 || cleaned.length > 160) {
    return null;
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailPattern.test(cleaned) ? cleaned : null;
}

export function sanitizeOtpCode(raw: string): string {
  return toEnglishDigits(raw).replace(/\D/g, '').slice(0, 6);
}

export function sanitizePriceInput(raw: string): string {
  return toEnglishDigits(raw).replace(/\D/g, '').slice(0, 12);
}

export function parsePriceValue(raw: string): number | null {
  const cleaned = sanitizePriceInput(raw);
  if (!cleaned) {
    return null;
  }
  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return null;
  }
  return numeric;
}

export function formatToman(amount: number): string {
  return `${new Intl.NumberFormat('fa-IR').format(Math.max(0, Math.round(amount)))} تومان`;
}

export function formatInputWithCommas(digits: string): string {
  const cleaned = sanitizePriceInput(digits);
  if (!cleaned) {
    return '';
  }
  return new Intl.NumberFormat('en-US').format(Number(cleaned));
}

export function validateOrderInput(input: {
  projectType: string;
  details: string;
  priceRaw: string;
  proposedDuration: string;
}): string | null {
  if (input.projectType.trim().length < 2) {
    return 'لطفاً نوع پروژه خود را مشخص کنید.';
  }
  if (input.details.trim().length < 10) {
    return 'جزئیات سفارش باید حداقل ۱۰ کاراکتر باشد.';
  }
  const parsedPrice = parsePriceValue(input.priceRaw);
  if (parsedPrice === null || parsedPrice <= 0) {
    return 'قیمت پیشنهادی معتبر وارد کنید.';
  }
  if (input.proposedDuration.trim().length < 2) {
    return 'مدت زمان پیشنهادی را وارد کنید.';
  }
  return null;
}

export function validateFullName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 2) {
    return 'نام و نام خانوادگی را وارد کنید.';
  }
  if (trimmed.length > 80) {
    return 'نام و نام خانوادگی طولانی است.';
  }
  return null;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: '' };
  }
  let points = 0;
  if (password.length >= 6) {
    points += 1;
  }
  if (password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password)) {
    points += 1;
  }
  if (password.length >= 10 && /[^a-zA-Z0-9]/.test(password)) {
    points += 1;
  }
  if (points <= 1) {
    return { score: 1, label: 'ضعیف' };
  }
  if (points === 2) {
    return { score: 2, label: 'متوسط' };
  }
  return { score: 3, label: 'قوی' };
}

export function validatePasswordPair(password: string, confirmPassword: string): string | null {
  if (password.length < 6) {
    return 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
  }
  if (password.length > 128) {
    return 'رمز عبور طولانی است.';
  }
  if (password !== confirmPassword) {
    return 'تکرار رمز عبور یکسان نیست.';
  }
  return null;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatJoinDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function formatMessageTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('fa-IR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
