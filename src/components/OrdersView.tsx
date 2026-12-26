import { MessageSquare, Plus } from 'lucide-react';
import type { AuthUser } from '../types/auth';
import type { OrderItem, OrderStatus } from '../types/portal';
import {
  ORDER_STATUS_LABELS,
  formatDateTime,
  formatToman,
  getServiceTitle,
} from '../utils/authLogic';

interface OrdersViewProps {
  user: AuthUser;
  orders: OrderItem[];
  onOpenOrderChat: (order: OrderItem) => void;
  onStatusChange: (orderId: string, status: OrderStatus) => Promise<void>;
  onNewOrder: () => void;
}

const STATUS_OPTIONS: OrderStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];

const STATUS_TEXT_COLORS: Record<OrderStatus, string> = {
  pending: 'text-amber-700',
  in_progress: 'text-[#1d4ed8]',
  completed: 'text-emerald-700',
  cancelled: 'text-slate-500',
};

export function OrdersView({
  user,
  orders,
  onOpenOrderChat,
  onStatusChange,
  onNewOrder,
}: OrdersViewProps) {
  return (
    <section className="space-y-6 panel-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {user.role === 'admin' ? 'مدیریت همه سفارش‌ها' : 'سفارش‌های من'}
          </h1>
          <p className="text-sm text-slate-500 tabular-nums">
            {orders.length} سفارش ثبت‌شده
          </p>
        </div>

        <button
          type="button"
          onClick={onNewOrder}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 text-sm font-medium text-white transition-colors hover:bg-[#1e40af] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>سفارش جدید</span>
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-16 text-center space-y-4">
          <p className="text-base font-medium text-slate-800">
            هنوز سفارشی ثبت نشده است.
          </p>
          <p className="text-sm text-slate-500">
            از بخش سفارش خدمات می‌توانید درخواست بات، سایت، اپلیکیشن یا طراحی و تدوین ثبت کنید.
          </p>
          <button
            type="button"
            onClick={onNewOrder}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1d4ed8] px-5 text-sm font-medium text-white hover:bg-[#1e40af] transition-colors whitespace-nowrap"
          >
            <span>ثبت اولین سفارش</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="divide-y divide-slate-100">
            {orders.map((order) => (
              <article key={order.id} className="p-5 sm:p-6 transition-colors hover:bg-slate-50/60">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700" dir="ltr">
                        {order.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getServiceTitle(order.serviceType)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTime(order.createdAt)}</span>
                      {user.role === 'admin' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700">{order.userName}</span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base font-bold text-slate-900">
                      {order.projectType}
                    </h2>

                    <p className="text-sm text-slate-600 leading-6 max-w-2xl">
                      {order.details}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600 tabular-nums">
                      <span>قیمت پیشنهادی: <strong className="text-slate-900">{formatToman(order.proposedPrice)}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>مدت زمان: <strong className="text-slate-900">{order.proposedDuration}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${STATUS_TEXT_COLORS[order.status]}`}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {user.role === 'admin' && (
                      <label className="sr-only" htmlFor={`status-${order.id}`}>
                        تغییر وضعیت سفارش {order.code}
                      </label>
                    )}
                    {user.role === 'admin' && (
                      <select
                        id={`status-${order.id}`}
                        value={order.status}
                        onChange={(event) => onStatusChange(order.id, event.target.value as OrderStatus)}
                        className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {ORDER_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenOrderChat(order)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-800 transition-colors hover:border-[#1d4ed8]/40 hover:text-[#1d4ed8] whitespace-nowrap shrink-0"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>گفتگو و پیگیری</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
