import type { UserRole } from './auth';

export type ServiceType = 'bot' | 'website' | 'app' | 'media';

export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export type NotificationType = 'order' | 'message' | 'status';

export type PortalTab = 'services' | 'orders' | 'messages' | 'account';

export interface ServiceDefinition {
  id: ServiceType;
  title: string;
  subtitle: string;
  promptLabel: string;
  promptPlaceholder: string;
  detailsPlaceholder: string;
  durationPlaceholder: string;
}

export interface OrderItem {
  id: string;
  code: string;
  userId: string;
  userName: string;
  userEmail: string;
  serviceType: ServiceType;
  projectType: string;
  details: string;
  proposedPrice: number;
  proposedDuration: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  orderId: string | null;
  customerId: string;
  customerName: string;
  customerEmail: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
  seenAt: string | null;
}

export interface ConversationSummary {
  conversationId: string;
  orderId: string | null;
  orderCode: string | null;
  orderTitle: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  lastMessage: string;
  lastMessageAt: string;
  lastSenderRole: UserRole;
  lastSeenAt: string | null;
  unreadCount: number;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  recipientRole: UserRole | 'all_admins';
  type: NotificationType;
  title: string;
  body: string;
  orderId: string | null;
  conversationId: string | null;
  read: boolean;
  createdAt: string;
}
