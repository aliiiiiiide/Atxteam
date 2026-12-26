import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountView } from './AccountView';
import { MessagesView } from './MessagesView';
import { OrdersView } from './OrdersView';
import { PortalHeader } from './PortalHeader';
import { ServicesView } from './ServicesView';
import {
  createOrderInFirestore,
  markAllNotificationsReadInFirestore,
  markConversationSeenInFirestore,
  markNotificationReadInFirestore,
  sendMessageInFirestore,
  subscribeConversations,
  subscribeMessages,
  subscribeNotifications,
  subscribeOrders,
  updateOrderStatusInFirestore,
} from '../services/firebasePortal';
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
  user: AuthUser;
  loggingOut: boolean;
  onLogout: () => void;
}

export function PortalShell({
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

  const handleListenerError = useCallback((err: Error) => {
    const quota = err.message.toLowerCase().includes('quota exceeded');
    showToast(
      quota
        ? 'سهمیه روزانه دیتابیس پر شده است.'
        : 'خطا در همگام‌سازی اطلاعات. لطفاً دوباره تلاش کنید.',
    );
  }, [showToast]);

  useEffect(() => {
    const unsubOrders = subscribeOrders(user, setOrders, handleListenerError);
    const unsubConversations = subscribeConversations(user, setConversations, handleListenerError);
    const unsubNotifications = subscribeNotifications(
      user,
      (payload) => {
        setNotifications(payload.notifications);
        setUnreadNotifications(payload.unreadCount);
      },
      handleListenerError,
    );
    return () => {
      unsubOrders();
      unsubConversations();
      unsubNotifications();
    };
  }, [user.id, user.role, user.email, user.fullName, user.createdAt, handleListenerError]);

  const activeConversation = useMemo(
    () => conversations.find((item) => item.conversationId === selectedConversationId),
    [conversations, selectedConversationId],
  );

  const conversationExists = Boolean(activeConversation);

  useEffect(() => {
    if (activeTab !== 'messages' || !selectedConversationId || !conversationExists) {
      setMessages([]);
      return;
    }
    const unsubMessages = subscribeMessages(
      selectedConversationId,
      setMessages,
      handleListenerError,
    );
    return () => {
      unsubMessages();
    };
  }, [activeTab, selectedConversationId, conversationExists, handleListenerError]);

  const unseenIncomingKey = useMemo(
    () =>
      messages
        .filter((msg) => msg.senderId !== user.id && msg.seenAt === null)
        .map((msg) => msg.id)
        .join(','),
    [messages, user.id],
  );

  const activeUnreadCount = activeConversation?.unreadCount ?? 0;

  useEffect(() => {
    if (activeTab !== 'messages' || !selectedConversationId || !conversationExists) {
      return;
    }
    if (!unseenIncomingKey && activeUnreadCount === 0) {
      return;
    }
    void markConversationSeenInFirestore(
      user,
      selectedConversationId,
      messages,
      activeUnreadCount > 0,
    ).catch(handleListenerError);
  }, [
    activeTab,
    selectedConversationId,
    conversationExists,
    unseenIncomingKey,
    activeUnreadCount,
    user,
    messages,
    handleListenerError,
  ]);

  const unreadMessages = conversations.reduce((sum, item) => sum + item.unreadCount, 0);

  async function handleCreateOrder(payload: {
    serviceType: ServiceType;
    projectType: string;
    details: string;
    proposedPrice: number;
    proposedDuration: string;
  }) {
    const result = await createOrderInFirestore(user, payload);
    setSelectedConversationId(result.conversationId);
    setActiveTab('messages');
    showToast(`سفارش ${result.orderCode} با موفقیت ثبت و برای تیم ارسال شد.`);
  }

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    const target = orders.find((item) => item.id === orderId);
    if (!target) {
      return;
    }
    await updateOrderStatusInFirestore(user, target, status);
    showToast('وضعیت سفارش به‌روزرسانی شد.');
  }

  async function handleSendMessage(conversationId: string, body: string) {
    const existing = conversations.find((item) => item.conversationId === conversationId);
    await sendMessageInFirestore(user, conversationId, body, existing);
  }

  function handleOpenOrderChat(order: OrderItem) {
    setSelectedConversationId(`order_${order.id}`);
    setActiveTab('messages');
  }

  function handleStartDirectChat() {
    setSelectedConversationId(`direct_${user.id}`);
    setActiveTab('messages');
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.read) {
      await markNotificationReadInFirestore(item.id);
    }
    if (item.conversationId) {
      setSelectedConversationId(item.conversationId);
      setActiveTab('messages');
    } else if (item.orderId) {
      setActiveTab('orders');
    }
  }

  async function handleMarkAllRead() {
    await markAllNotificationsReadInFirestore(notifications);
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
