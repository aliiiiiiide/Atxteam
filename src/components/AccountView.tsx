import { Bell, CheckCheck, LogOut, MessageSquare, Package } from 'lucide-react';
import type { AuthUser } from '../types/auth';
import type { NotificationItem, OrderItem } from '../types/portal';
import {
  ORDER_STATUS_LABELS,
  formatDateTime,
  formatJoinDate,
  formatToman,
  getServiceTitle,
} from '../utils/authLogic';

interface AccountViewProps {
  user: AuthUser;
  orders: OrderItem[];
  notifications: NotificationItem[];
  unreadNotifications: number;
  loggingOut: boolean;
  onOpenOrderChat: (order: OrderItem) => void;
  onNotificationClick: (item: NotificationItem) => void;
  onMarkAllRead: () => void;
  onStartDirectChat: () => void;
  onLogout: () => void;
}

export function AccountView({
  user,
  orders,
  notifications,
  unreadNotifications,
  loggingOut,
  onOpenOrderChat,
  onNotificationClick,
  onMarkAllRead,
  onStartDirectChat,
  onLogout,
}: AccountViewProps) {
  return (
    <section className="space-y-6 panel-enter">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="space-y-2 min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 truncate">{user.fullName}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span dir="ltr" className="font-mono text-slate-700">{user.email}</span>
            <span aria-hidden="true">·</span>
            <span>{user.role === 'admin' ? 'مدیر تیم ای تی اکس' : 'حساب کاربری'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">عضویت {formatJoinDate(user.createdAt)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {user.role === 'member' && (
            <button
              type="button"
              onClick={onStartDirectChat}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:border-[#1d4ed8]/40 hover:text-[#1d4ed8] whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span>ارسال پیام</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>خروج از حساب</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-[#1d4ed8]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">
                {user.role === 'admin' ? 'آخرین سفارش‌ها' : 'سفارش‌های من'}
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">{orders.length}</span>
          </div>

          <div className="divide-y divide-slate-100">
            {orders.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-slate-500">
                سفارشی در این حساب ثبت نشده است.
              </div>
            ) : (
              orders.slice(0, 6).map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onOpenOrderChat(order)}
                  className="w-full px-5 py-4 text-right transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {order.projectType}
                    </span>
                    <span className="text-xs font-medium text-[#1d4ed8] whitespace-nowrap shrink-0">
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-mono" dir="ltr">{order.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getServiceTitle(order.serviceType)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatToman(order.proposedPrice)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#1d4ed8]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">اعلان‌های من</h2>
            </div>
            {unreadNotifications > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1d4ed8] hover:text-[#1e40af] whitespace-nowrap"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>خواندن همه</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-slate-500">
                هنوز اعلانی دریافت نکرده‌اید.
              </div>
            ) : (
              notifications.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNotificationClick(item)}
                  className={`w-full px-5 py-3.5 text-right transition-colors hover:bg-slate-50 ${
                    item.read ? 'bg-white' : 'bg-[#eff6ff]/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-sm ${item.read ? 'font-medium text-slate-800' : 'font-semibold text-slate-900'}`}>
                      {item.title}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-5">
                    {item.body}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
