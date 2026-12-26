import { useCallback, useEffect, useState } from 'react';
import { AccountView } from './AccountView';
import { MessagesView } from './MessagesView';
import { OrdersView } from './OrdersView';
import { PortalHeader } from './PortalHeader';
import { ServicesView } from './ServicesView';
import {
  createOrder,
  fetchConversations,
  fetchMessages,
  fetchNotifications,
  fetchOrders,
  markAllNotificationsRead,
  markConversationSeen,
  markNotificationRead,
  sendMessage,
  updateOrderStatus,
} from '../services/portalApi';
import type { AuthUser } from '../types/auth';
import type {
  ChatMessage,
  ConversationSummary,
  NotificationItem,
  OrderItem,
  OrderStatus,
  PortalTab,
  ServiceType,
} from '../types/portal';

interface PortalShellProps {
  token: string;
  user: AuthUser;
  loggingOut: boolean;
  onLogout: () => void;
}

export function PortalShell({
  token,
  user,
  loggingOut,
  onLogout,
}: PortalShellProps) {
  const [activeTab, setActiveTab] = useState<PortalTab>('services');
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((current) => (current === text ? null : current));
    }, 3200);
  }, []);

  const refreshSummary = useCallback(async () => {
    try {
      const [ordersData, convsData, notifData] = await Promise.all([
        fetchOrders(token),
        fetchConversations(token),
        fetchNotifications(token),
      ]);
      setOrders(ordersData);
      setConversations(convsData);
      setNotifications(notifData.notifications);
      setUnreadNotifications(notifData.unreadCount);
    } catch {
      return;
    }
  }, [token]);

  const loadThread = useCallback(async (conversationId: string, markSeen: boolean) => {
    try {
      if (markSeen) {
        await markConversationSeen(token, conversationId);
      }
      const thread = await fetchMessages(token, conversationId);
      setMessages(thread);
      if (markSeen) {
        await refreshSummary();
      }
    } catch {
      return;
    }
  }, [token, refreshSummary]);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      refreshSummary();
      if (activeTab === 'messages' && selectedConversationId) {
        loadThread(selectedConversationId, true);
      }
    }, 4000);
    return () => window.clearInterval(interval);
  }, [activeTab, selectedConversationId, refreshSummary, loadThread]);

  useEffect(() => {
    if (activeTab === 'messages' && selectedConversationId) {
      loadThread(selectedConversationId, true);
    }
  }, [activeTab, selectedConversationId, loadThread]);

  const unreadMessages = conversations.reduce((sum, item) => sum + item.unreadCount, 0);

  async function handleCreateOrder(payload: {
    serviceType: ServiceType;
    projectType: string;
    details: string;
    proposedPrice: number;
    proposedDuration: string;
  }) {
    const result = await createOrder(token, payload);
    await refreshSummary();
    setSelectedConversationId(result.conversationId);
    setActiveTab('messages');
    await loadThread(result.conversationId, false);
    showToast(`سفارش ${result.order.code} با موفقیت ثبت و برای تیم ارسال شد.`);
  }

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    await updateOrderStatus(token, orderId, status);
    await refreshSummary();
    showToast('وضعیت سفارش به‌روزرسانی شد.');
  }

  async function handleSendMessage(conversationId: string, body: string) {
    await sendMessage(token, conversationId, body);
    await loadThread(conversationId, false);
    await refreshSummary();
  }

  function handleOpenOrderChat(order: OrderItem) {
    const conversationId = `order:${order.id}`;
    setSelectedConversationId(conversationId);
    setActiveTab('messages');
  }

  function handleStartDirectChat() {
    const conversationId = `direct:${user.id}`;
    setSelectedConversationId(conversationId);
    setActiveTab('messages');
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.read) {
      await markNotificationRead(token, item.id);
    }
    if (item.conversationId) {
      setSelectedConversationId(item.conversationId);
      setActiveTab('messages');
    } else if (item.orderId) {
      setActiveTab('orders');
    }
    await refreshSummary();
  }

  async function handleMarkAllRead() {
    await markAllNotificationsRead(token);
    await refreshSummary();
  }

  return (
    <div className="min-h-screen bg-[#f5f6f8] text-[#0f172a] flex flex-col">
      <PortalHeader
        user={user}
        activeTab={activeTab}
        notifications={notifications}
        unreadNotifications={unreadNotifications}
        unreadMessages={unreadMessages}
        onTabChange={setActiveTab}
        onNotificationClick={handleNotificationClick}
        onMarkAllRead={handleMarkAllRead}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-xl bg-[#0f172a] px-4 py-2.5 text-sm font-medium text-white shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-7 sm:py-10">
        {activeTab === 'services' && (
          <ServicesView onCreateOrder={handleCreateOrder} />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            user={user}
            orders={orders}
            onOpenOrderChat={handleOpenOrderChat}
            onStatusChange={handleStatusChange}
            onNewOrder={() => setActiveTab('services')}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            user={user}
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            messages={messages}
            onSelectConversation={setSelectedConversationId}
            onStartDirectChat={handleStartDirectChat}
            onSendMessage={handleSendMessage}
          />
        )}

        {activeTab === 'account' && (
          <AccountView
            user={user}
            orders={orders}
            notifications={notifications}
            unreadNotifications={unreadNotifications}
            loggingOut={loggingOut}
            onOpenOrderChat={handleOpenOrderChat}
            onNotificationClick={handleNotificationClick}
            onMarkAllRead={handleMarkAllRead}
            onStartDirectChat={handleStartDirectChat}
            onLogout={onLogout}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/70 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 text-xs text-slate-400">
          <span>© ۱۴۰۵ تیم ای تی اکس</span>
          <span>Atxeitaateam</span>
        </div>
      </footer>
    </div>
  );
}
