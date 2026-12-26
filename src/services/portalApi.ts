import { parseApiResponse } from './authApi';
import type {
  ChatMessage,
  ConversationSummary,
  NotificationItem,
  OrderItem,
  OrderStatus,
  ServiceType,
} from '../types/portal';

function authHeaders(token: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchOrders(token: string): Promise<OrderItem[]> {
  const response = await fetch('/api/orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseApiResponse<{ orders: OrderItem[] }>(response);
  return data.orders;
}

export async function createOrder(
  token: string,
  payload: {
    serviceType: ServiceType;
    projectType: string;
    details: string;
    proposedPrice: number;
    proposedDuration: string;
  },
): Promise<{ order: OrderItem; conversationId: string }> {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<{ order: OrderItem; conversationId: string }>(response);
}

export async function updateOrderStatus(
  token: string,
  orderId: string,
  status: OrderStatus,
): Promise<OrderItem> {
  const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ status }),
  });
  const data = await parseApiResponse<{ order: OrderItem }>(response);
  return data.order;
}

export async function fetchConversations(token: string): Promise<ConversationSummary[]> {
  const response = await fetch('/api/conversations', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseApiResponse<{ conversations: ConversationSummary[] }>(response);
  return data.conversations;
}

export async function fetchMessages(token: string, conversationId: string): Promise<ChatMessage[]> {
  const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseApiResponse<{ messages: ChatMessage[] }>(response);
  return data.messages;
}

export async function sendMessage(
  token: string,
  conversationId: string,
  body: string,
): Promise<ChatMessage> {
  const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ body }),
  });
  const data = await parseApiResponse<{ message: ChatMessage }>(response);
  return data.message;
}

export async function markConversationSeen(token: string, conversationId: string): Promise<void> {
  await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/seen`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

export async function fetchNotifications(
  token: string,
): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
  const response = await fetch('/api/notifications', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseApiResponse<{ notifications: NotificationItem[]; unreadCount: number }>(response);
}

export async function markNotificationRead(token: string, id: string): Promise<void> {
  await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

export async function markAllNotificationsRead(token: string): Promise<void> {
  await fetch('/api/notifications/read-all', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}
