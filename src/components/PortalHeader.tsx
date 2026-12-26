import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../types/auth';
import type { NotificationItem, PortalTab } from '../types/portal';
import { formatDateTime } from '../utils/authLogic';

interface PortalHeaderProps {
  user: AuthUser;
  activeTab: PortalTab;
  notifications: NotificationItem[];
  unreadNotifications: number;
  unreadMessages: number;
  onTabChange: (tab: PortalTab) => void;
  onNotificationClick: (item: NotificationItem) => void;
  onMarkAllRead: () => void;
}

export function PortalHeader({
  user,
  activeTab,
  notifications,
  unreadNotifications,
  unreadMessages,
  onTabChange,
  onNotificationClick,
  onMarkAllRead,
}: PortalHeaderProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const navItems: { key: PortalTab; label: string; count?: number }[] = [
    { key: 'services', label: 'سفارش خدمات' },
    { key: 'orders', label: user.role === 'admin' ? 'همه سفارش‌ها' : 'سفارش‌های من' },
    { key: 'messages', label: 'پیام‌ها', count: unreadMessages },
    { key: 'account', label: 'پنل کاربری' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 h-16">
        <button
          type="button"
          onClick={() => onTabChange('services')}
          className="flex items-center gap-2.5 text-slate-900 whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f172a] text-white">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            تیم ای تی اکس
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="منوی اصلی">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onTabChange(item.key)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#1d4ed8]' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                {item.count && item.count > 0 ? (
                  <span className="mr-1.5 font-mono text-xs font-semibold text-[#1d4ed8] tabular-nums">
                    ({item.count})
                  </span>
                ) : null}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#1d4ed8] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="relative shrink-0" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={`اعلان‌ها${unreadNotifications > 0 ? ` (${unreadNotifications} خوانده نشده)` : ''}`}
            aria-expanded={open}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <Bell className="h-4.5 w-4.5" strokeWidth={1.8} />
            {unreadNotifications > 0 && (
              <span
                data-testid="bell-unread-count"
                className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1d4ed8] px-1 font-mono text-[11px] font-semibold text-white tabular-nums"
              >
                {unreadNotifications > 99 ? '99+' : unreadNotifications}
              </span>
            )}
          </button>

          {open && (
            <div
              role="dialog"
              aria-label="لیست اعلان‌ها"
              className="absolute left-0 top-12 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.12)] overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-sm font-semibold text-slate-900">اعلان‌ها</span>
                {unreadNotifications > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1d4ed8] hover:text-[#1e40af] whitespace-nowrap"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>خوانده شد</span>
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="px-4 py-10 text-center text-sm text-slate-500">
                    هنوز اعلانی ثبت نشده است.
                  </div>
                ) : (
                  notifications.slice(0, 20).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onNotificationClick(item);
                      }}
                      className={`w-full px-4 py-3 text-right transition-colors hover:bg-slate-50 ${
                        item.read ? 'bg-white' : 'bg-[#eff6ff]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-sm ${item.read ? 'font-medium text-slate-800' : 'font-semibold text-slate-900'}`}>
                          {item.title}
                        </span>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-5">
                        {item.body}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <nav className="flex md:hidden items-center gap-1 border-t border-slate-100 px-3 py-1.5 overflow-x-auto" aria-label="منوی موبایل">
        {navItems.map((item) => {
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onTabChange(item.key)}
              className={`flex-1 min-w-fit rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'bg-[#eff6ff] text-[#1d4ed8]' : 'text-slate-600'
              }`}
            >
              <span>{item.label}</span>
              {item.count && item.count > 0 ? (
                <span className="mr-1 font-mono tabular-nums">({item.count})</span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
