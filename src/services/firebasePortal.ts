import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import type { AuthUser, UserRole } from '../types/auth';
import type {
  ChatMessage,
  ConversationSummary,
  NotificationItem,
  OrderItem,
  OrderStatus,
  ServiceType,
} from '../types/portal';
import { ORDER_STATUS_LABELS, formatToman, getServiceTitle } from '../utils/authLogic';

const BOOTSTRAPPED_ADMIN_EMAIL = 'lysmyy05@gmail.com';

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

function toNullableIsoString(value: unknown): string | null {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return null;
}

function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function generateOrderCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const stamp = Date.now().toString(36).slice(-3).toUpperCase();
  return `ATX-${stamp}${num}`;
}

export async function ensureUserProfile(firebaseUser: User): Promise<AuthUser> {
  const uid = firebaseUser.uid;
  const email = (firebaseUser.email ?? '').trim().toLowerCase();
  const displayName = clampText(firebaseUser.displayName || email.split('@')[0] || 'کاربر تیم', 80);
  const photoURL = (firebaseUser.photoURL ?? '').slice(0, 500);
  const userPath = `users/${uid}`;

  let isAdminUser = email === BOOTSTRAPPED_ADMIN_EMAIL && firebaseUser.emailVerified;
  if (!isAdminUser) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      isAdminUser = adminSnap.exists();
    } catch {
      isAdminUser = false;
    }
  }

  const targetRole: UserRole = isAdminUser ? 'admin' : 'member';

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        email,
        fullName: displayName.length >= 2 ? displayName : 'کاربر',
        photoURL,
        role: targetRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        id: uid,
        email,
        fullName: displayName.length >= 2 ? displayName : 'کاربر',
        role: targetRole,
        createdAt: new Date().toISOString(),
      };
    }

    const data = snap.data();
    const effectiveRole: UserRole = isAdminUser ? 'admin' : (data.role === 'admin' ? 'admin' : 'member');

    return {
      id: uid,
      email: typeof data.email === 'string' ? data.email : email,
      fullName: typeof data.fullName === 'string' ? data.fullName : displayName,
      role: effectiveRole,
      createdAt: toIsoString(data.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeOrders(
  user: AuthUser,
  onData: (orders: OrderItem[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'orders';
  const q = user.role === 'admin'
    ? query(collection(db, path), limit(100))
    : query(collection(db, path), where('userId', '==', user.id), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: OrderItem[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          code: String(data.code ?? ''),
          userId: String(data.userId ?? ''),
          userName: String(data.userName ?? ''),
          userEmail: String(data.userEmail ?? ''),
          serviceType: (data.serviceType ?? 'bot') as ServiceType,
          projectType: String(data.projectType ?? ''),
          details: String(data.details ?? ''),
          proposedPrice: Number(data.proposedPrice ?? 0),
          proposedDuration: String(data.proposedDuration ?? ''),
          status: (data.status ?? 'pending') as OrderStatus,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeConversations(
  user: AuthUser,
  onData: (conversations: ConversationSummary[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'conversations';
  const q = user.role === 'admin'
    ? query(collection(db, path), limit(100))
    : query(collection(db, path), where('customerId', '==', user.id), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ConversationSummary[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const orderId = String(data.orderId ?? '');
        const orderCode = String(data.orderCode ?? '');
        const unreadForAdmin = Number(data.unreadForAdmin ?? 0);
        const unreadForCustomer = Number(data.unreadForCustomer ?? 0);
        return {
          conversationId: docSnap.id,
          orderId: orderId || null,
          orderCode: orderCode || null,
          orderTitle: String(data.orderTitle ?? 'گفتگوی مستقیم'),
          customerId: String(data.customerId ?? ''),
          customerName: String(data.customerName ?? ''),
          customerEmail: String(data.customerEmail ?? ''),
          lastMessage: String(data.lastMessage ?? ''),
          lastMessageAt: toIsoString(data.lastMessageAt),
          lastSenderRole: data.lastSenderRole === 'admin' ? 'admin' : 'member',
          lastSeenAt: null,
          unreadCount: user.role === 'admin' ? unreadForAdmin : unreadForCustomer,
        };
      });
      list.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeMessages(
  conversationId: string,
  onData: (messages: ChatMessage[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = `conversations/${conversationId}/messages`;
  const q = query(collection(db, path), limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ChatMessage[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          conversationId: String(data.conversationId ?? conversationId),
          orderId: conversationId.startsWith('order_') ? conversationId.slice(6) : null,
          customerId: String(data.customerId ?? ''),
          customerName: '',
          customerEmail: '',
          senderId: String(data.senderId ?? ''),
          senderName: String(data.senderName ?? ''),
          senderRole: data.senderRole === 'admin' ? 'admin' : 'member',
          body: String(data.body ?? ''),
          createdAt: toIsoString(data.createdAt),
          seenAt: toNullableIsoString(data.seenAt),
        };
      });
      list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeNotifications(
  user: AuthUser,
  onData: (payload: { notifications: NotificationItem[]; unreadCount: number }) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'notifications';
  const personalMap = new Map<string, NotificationItem>();
  const adminMap = new Map<string, NotificationItem>();

  const emitMerged = () => {
    const merged = new Map<string, NotificationItem>();
    personalMap.forEach((value, key) => merged.set(key, value));
    adminMap.forEach((value, key) => merged.set(key, value));
    const list = Array.from(merged.values());
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const unreadCount = list.filter((item) => !item.read).length;
    onData({ notifications: list.slice(0, 60), unreadCount });
  };

  const mapDoc = (id: string, data: Record<string, unknown>): NotificationItem => {
    const orderId = String(data.orderId ?? '');
    const conversationId = String(data.conversationId ?? '');
    return {
      id,
      recipientId: String(data.recipientId ?? ''),
      recipientRole: (data.recipientRole ?? 'member') as NotificationItem['recipientRole'],
      type: (data.type ?? 'message') as NotificationItem['type'],
      title: String(data.title ?? ''),
      body: String(data.body ?? ''),
      orderId: orderId || null,
      conversationId: conversationId || null,
      read: Boolean(data.read),
      createdAt: toIsoString(data.createdAt),
    };
  };

  const unsubs: Unsubscribe[] = [];

  const personalQuery = query(
    collection(db, path),
    where('recipientId', '==', user.id),
    limit(50),
  );

  unsubs.push(
    onSnapshot(
      personalQuery,
      (snapshot) => {
        personalMap.clear();
        snapshot.docs.forEach((docSnap) => {
          personalMap.set(docSnap.id, mapDoc(docSnap.id, docSnap.data()));
        });
        emitMerged();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    ),
  );

  if (user.role === 'admin') {
    const adminQuery = query(
      collection(db, path),
      where('recipientRole', '==', 'all_admins'),
      limit(50),
    );
    unsubs.push(
      onSnapshot(
        adminQuery,
        (snapshot) => {
          adminMap.clear();
          snapshot.docs.forEach((docSnap) => {
            adminMap.set(docSnap.id, mapDoc(docSnap.id, docSnap.data()));
          });
          emitMerged();
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, path);
          } catch (wrapped) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        },
      ),
    );
  }

  return () => {
    unsubs.forEach((unsub) => unsub());
  };
}

export async function createOrderInFirestore(
  user: AuthUser,
  payload: {
    serviceType: ServiceType;
    projectType: string;
    details: string;
    proposedPrice: number;
    proposedDuration: string;
  },
): Promise<{ orderId: string; orderCode: string; conversationId: string }> {
  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;
  const orderCode = generateOrderCode();
  const conversationId = `order_${orderId}`;
  const conversationRef = doc(db, 'conversations', conversationId);
  const msgRef = doc(collection(db, 'conversations', conversationId, 'messages'));

  const projectType = clampText(payload.projectType, 120);
  const details = clampText(payload.details, 2000);
  const proposedDuration = clampText(payload.proposedDuration, 80);
  const userName = clampText(user.fullName, 80);
  const serviceTitle = getServiceTitle(payload.serviceType);
  const orderTitle = clampText(`${serviceTitle}: ${projectType}`, 140);

  const initialMessageBody = clampText(
    [
      `ثبت سفارش ${orderCode}`,
      `خدمت: ${serviceTitle}`,
      `نوع پروژه: ${projectType}`,
      `قیمت پیشنهادی: ${formatToman(payload.proposedPrice)}`,
      `مدت زمان پیشنهادی: ${proposedDuration}`,
      `توضیحات: ${details}`,
    ].join('\n'),
    2000,
  );

  const batch = writeBatch(db);

  batch.set(orderRef, {
    code: orderCode,
    userId: user.id,
    userName,
    userEmail: user.email,
    serviceType: payload.serviceType,
    projectType,
    details,
    proposedPrice: Math.round(payload.proposedPrice),
    proposedDuration,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(conversationRef, {
    orderId,
    orderCode,
    orderTitle,
    customerId: user.id,
    customerName: userName,
    customerEmail: user.email,
    lastMessage: clampText(`سفارش جدید ${orderCode} ثبت شد.`, 500),
    lastMessageAt: serverTimestamp(),
    lastSenderRole: user.role,
    unreadForAdmin: user.role === 'admin' ? 0 : 1,
    unreadForCustomer: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(msgRef, {
    conversationId,
    customerId: user.id,
    senderId: user.id,
    senderName: userName,
    senderRole: user.role,
    body: initialMessageBody,
    createdAt: serverTimestamp(),
    seenAt: null,
  });

  if (user.role !== 'admin') {
    const notifRef = doc(collection(db, 'notifications'));
    batch.set(notifRef, {
      recipientId: 'all_admins',
      recipientRole: 'all_admins',
      senderId: user.id,
      type: 'order',
      title: clampText(`سفارش جدید ${orderCode}`, 120),
      body: clampText(`${userName} — ${serviceTitle}: ${projectType}`, 300),
      orderId,
      conversationId,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { orderId, orderCode, conversationId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function updateOrderStatusInFirestore(
  user: AuthUser,
  order: OrderItem,
  status: OrderStatus,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', order.id), {
    status,
    updatedAt: serverTimestamp(),
  });

  const notifRef = doc(collection(db, 'notifications'));
  batch.set(notifRef, {
    recipientId: order.userId,
    recipientRole: 'member',
    senderId: user.id,
    type: 'status',
    title: clampText(`تغییر وضعیت سفارش ${order.code}`, 120),
    body: clampText(`وضعیت سفارش «${order.projectType}» به «${ORDER_STATUS_LABELS[status]}» تغییر کرد.`, 300),
    orderId: order.id,
    conversationId: `order_${order.id}`,
    read: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function sendMessageInFirestore(
  user: AuthUser,
  conversationId: string,
  rawBody: string,
  existingConversation: ConversationSummary | undefined,
): Promise<void> {
  const body = clampText(rawBody, 2000);
  if (!body) {
    return;
  }

  const customerId = existingConversation
    ? existingConversation.customerId
    : conversationId.startsWith('direct_')
      ? conversationId.slice(7)
      : user.id;

  const userName = clampText(user.fullName, 80);
  const convRef = doc(db, 'conversations', conversationId);
  const msgRef = doc(collection(db, 'conversations', conversationId, 'messages'));
  const batch = writeBatch(db);

  if (!existingConversation && conversationId === `direct_${user.id}`) {
    batch.set(convRef, {
      orderId: '',
      orderCode: '',
      orderTitle: 'گفتگوی مستقیم با تیم',
      customerId: user.id,
      customerName: userName,
      customerEmail: user.email,
      lastMessage: clampText(body, 500),
      lastMessageAt: serverTimestamp(),
      lastSenderRole: user.role,
      unreadForAdmin: user.role === 'admin' ? 0 : 1,
      unreadForCustomer: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (user.role === 'admin') {
    batch.update(convRef, {
      lastMessage: clampText(body, 500),
      lastMessageAt: serverTimestamp(),
      lastSenderRole: 'admin',
      unreadForCustomer: increment(1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(convRef, {
      lastMessage: clampText(body, 500),
      lastMessageAt: serverTimestamp(),
      lastSenderRole: 'member',
      unreadForAdmin: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(msgRef, {
    conversationId,
    customerId,
    senderId: user.id,
    senderName: userName,
    senderRole: user.role,
    body,
    createdAt: serverTimestamp(),
    seenAt: null,
  });

  if (user.role === 'admin') {
    const notifRef = doc(collection(db, 'notifications'));
    batch.set(notifRef, {
      recipientId: customerId,
      recipientRole: 'member',
      senderId: user.id,
      type: 'message',
      title: clampText(`پیام جدید از ${userName}`, 120),
      body: clampText(body, 300),
      orderId: existingConversation?.orderId ?? '',
      conversationId,
      read: false,
      createdAt: serverTimestamp(),
    });
  } else {
    const notifRef = doc(collection(db, 'notifications'));
    batch.set(notifRef, {
      recipientId: 'all_admins',
      recipientRole: 'all_admins',
      senderId: user.id,
      type: 'message',
      title: clampText(`پیام جدید از ${userName}`, 120),
      body: clampText(body, 300),
      orderId: existingConversation?.orderId ?? '',
      conversationId,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${conversationId}/messages`);
  }
}

export async function markConversationSeenInFirestore(
  user: AuthUser,
  conversationId: string,
  messages: ChatMessage[],
  hasUnreadCount: boolean,
): Promise<void> {
  const unseenIncoming = messages.filter(
    (msg) => msg.senderId !== user.id && msg.seenAt === null,
  );
  if (unseenIncoming.length === 0 && !hasUnreadCount) {
    return;
  }

  const batch = writeBatch(db);
  unseenIncoming.slice(0, 100).forEach((msg) => {
    batch.update(doc(db, 'conversations', conversationId, 'messages', msg.id), {
      seenAt: serverTimestamp(),
    });
  });

  if (hasUnreadCount) {
    const convRef = doc(db, 'conversations', conversationId);
    if (user.role === 'admin') {
      batch.update(convRef, {
        unreadForAdmin: 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(convRef, {
        unreadForCustomer: 0,
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function markNotificationReadInFirestore(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsReadInFirestore(
  notifications: NotificationItem[],
): Promise<void> {
  const unread = notifications.filter((item) => !item.read).slice(0, 100);
  if (unread.length === 0) {
    return;
  }

  const batch = writeBatch(db);
  unread.forEach((item) => {
    batch.update(doc(db, 'notifications', item.id), {
      read: true,
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}
