import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';

type UserRole = 'admin' | 'member';
type ServiceType = 'bot' | 'website' | 'app' | 'media';
type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
type NotificationType = 'order' | 'message' | 'status';

interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
}

interface StoredOrder {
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

interface StoredMessage {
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

interface StoredNotification {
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

interface OtpRecord {
  codeHash: string;
  expiresAt: number;
  resendAt: number;
  attemptsLeft: number;
}

interface VerificationRecord {
  email: string;
  expiresAt: number;
}

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

interface RateRecord {
  count: number;
  resetAt: number;
}

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const VERIFICATION_TTL_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const SERVICE_LABELS: Record<ServiceType, string> = {
  bot: 'سفارش بات',
  website: 'سفارش سایت',
  app: 'سفارش اپلیکیشن',
  media: 'طراحی بنر، تدوین و انیمیشن',
};

const ORDER_STATUSES: OrderStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];
const SERVICE_TYPES: ServiceType[] = ['bot', 'website', 'app', 'media'];

const signingSecret = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
  ? process.env.SESSION_SECRET
  : crypto.randomBytes(32).toString('hex');

const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';

const dataDir = process.env.VERCEL
  ? path.resolve('/tmp', 'atx-data')
  : path.resolve(process.cwd(), 'data');

const usersPath = path.resolve(dataDir, 'users.json');
const ordersPath = path.resolve(dataDir, 'orders.json');
const messagesPath = path.resolve(dataDir, 'messages.json');
const notificationsPath = path.resolve(dataDir, 'notifications.json');

const otpStore = new Map<string, OtpRecord>();
const verificationStore = new Map<string, VerificationRecord>();
const sessionStore = new Map<string, SessionRecord>();
const rateStore = new Map<string, RateRecord>();

function ensureSafeDataPath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(dataDir + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

function readJsonList<T>(filePath: string): T[] {
  const safePath = ensureSafeDataPath(filePath);
  if (!fs.existsSync(safePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonList<T>(filePath: string, items: T[]): void {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const safePath = ensureSafeDataPath(filePath);
  const tempPath = ensureSafeDataPath(path.resolve(dataDir, `${path.basename(filePath)}.${crypto.randomUUID()}.tmp`));
  fs.writeFileSync(tempPath, JSON.stringify(items, null, 2), 'utf8');
  fs.renameSync(tempPath, safePath);
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.length < 5 || cleaned.length > 160) {
    return null;
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailPattern.test(cleaned) ? cleaned : null;
}

function sanitizeOtp(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const digits = normalizeDigits(raw).replace(/\D/g, '');
  return /^\d{6}$/.test(digits) ? digits : null;
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function hashOtp(email: string, code: string): string {
  return crypto
    .createHmac('sha256', signingSecret)
    .update(`${email}:${code}`)
    .digest('hex');
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessionStore.set(token, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const current = rateStore.get(key);
  if (!current || current.resetAt <= now) {
    rateStore.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= maxRequests) {
    return false;
  }
  current.count += 1;
  return true;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length >= 32 ? token : null;
}

function resolveAuthenticatedUser(req: Request): StoredUser | null {
  const token = getBearerToken(req);
  if (!token) {
    return null;
  }
  const session = sessionStore.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    sessionStore.delete(token);
    return null;
  }
  const users = readJsonList<StoredUser>(usersPath);
  const found = users.find((entry) => entry.id === session.userId);
  if (!found) {
    sessionStore.delete(token);
    return null;
  }
  return found;
}

function addNotification(notification: Omit<StoredNotification, 'id' | 'read' | 'createdAt'>): StoredNotification {
  const notifications = readJsonList<StoredNotification>(notificationsPath);
  const entry: StoredNotification = {
    ...notification,
    id: crypto.randomUUID(),
    read: false,
    createdAt: new Date().toISOString(),
  };
  notifications.unshift(entry);
  writeJsonList(notificationsPath, notifications.slice(0, 500));
  return entry;
}

function isNotificationForUser(notification: StoredNotification, user: StoredUser): boolean {
  if (user.role === 'admin' && notification.recipientRole === 'all_admins') {
    return true;
  }
  return notification.recipientId === user.id;
}

async function sendEmailOtpIfConfigured(email: string, code: string): Promise<'email' | 'preview'> {
  const apiUrl = process.env.EMAIL_API_URL?.trim();
  const apiKey = process.env.EMAIL_API_KEY?.trim();
  const fromAddress = process.env.EMAIL_FROM?.trim();
  if (!apiUrl || !apiKey || !fromAddress) {
    return 'preview';
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(apiUrl);
  } catch {
    return 'preview';
  }
  if (parsedUrl.protocol !== 'https:') {
    return 'preview';
  }
  const response = await fetch(parsedUrl.toString(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [email],
      subject: 'کد تایید ورود به تیم ای تی اکس',
      text: `کد تایید ۶ رقمی شما برای تیم ای تی اکس: ${code}`,
    }),
  });
  if (!response.ok) {
    throw new Error('Email provider rejected request');
  }
  return 'email';
}

function cleanupExpired(): void {
  const now = Date.now();
  for (const [key, value] of otpStore.entries()) {
    if (value.expiresAt <= now) {
      otpStore.delete(key);
    }
  }
  for (const [key, value] of verificationStore.entries()) {
    if (value.expiresAt <= now) {
      verificationStore.delete(key);
    }
  }
  for (const [key, value] of sessionStore.entries()) {
    if (value.expiresAt <= now) {
      sessionStore.delete(key);
    }
  }
  for (const [key, value] of rateStore.entries()) {
    if (value.resetAt <= now) {
      rateStore.delete(key);
    }
  }
}

function buildConversationSummaries(user: StoredUser) {
  const messages = readJsonList<StoredMessage>(messagesPath);
  const orders = readJsonList<StoredOrder>(ordersPath);
  const grouped = new Map<string, StoredMessage[]>();

  for (const message of messages) {
    if (user.role !== 'admin' && message.customerId !== user.id) {
      continue;
    }
    const existing = grouped.get(message.conversationId) ?? [];
    existing.push(message);
    grouped.set(message.conversationId, existing);
  }

  const summaries = Array.from(grouped.entries()).map(([conversationId, list]) => {
    const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = sorted[sorted.length - 1];
    const order = latest.orderId ? orders.find((entry) => entry.id === latest.orderId) : undefined;
    const unreadCount = sorted.filter((msg) => msg.senderId !== user.id && !msg.seenAt).length;
    return {
      conversationId,
      orderId: latest.orderId,
      orderCode: order?.code ?? null,
      orderTitle: order ? `${SERVICE_LABELS[order.serviceType]} — ${order.projectType}` : 'گفتگوی مستقیم با پشتیبانی',
      customerId: latest.customerId,
      customerName: latest.customerName,
      customerEmail: latest.customerEmail,
      lastMessage: latest.body,
      lastMessageAt: latest.createdAt,
      lastSenderRole: latest.senderRole,
      lastSeenAt: latest.seenAt,
      unreadCount,
    };
  });

  summaries.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  return summaries;
}

if (!process.env.VERCEL) {
  setInterval(cleanupExpired, 60 * 1000).unref();
}

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/auth/request-otp', async (req: Request, res: Response) => {
    cleanupExpired();
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`otp-ip:${clientIp}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: 'آدرس ایمیل معتبر نیست.' });
      return;
    }

    const users = readJsonList<StoredUser>(usersPath);
    const existingUser = users.find((entry) => entry.email === email);
    if (existingUser) {
      res.json({ alreadyRegistered: true, email });
      return;
    }

    const existingOtp = otpStore.get(email);
    const now = Date.now();
    if (existingOtp && existingOtp.resendAt > now) {
      const retryAfterSeconds = Math.ceil((existingOtp.resendAt - now) / 1000);
      res.status(429).json({
        error: 'لطفاً پیش از ارسال مجدد کد کمی صبر کنید.',
        retryAfterSeconds,
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    let deliveryMode: 'email' | 'preview';
    try {
      deliveryMode = await sendEmailOtpIfConfigured(email, code);
    } catch {
      res.status(502).json({ error: 'ارسال ایمیل انجام نشد. دوباره تلاش کنید.' });
      return;
    }

    otpStore.set(email, {
      codeHash: hashOtp(email, code),
      expiresAt: now + OTP_TTL_MS,
      resendAt: now + RESEND_COOLDOWN_MS,
      attemptsLeft: MAX_OTP_ATTEMPTS,
    });

    res.json({
      alreadyRegistered: false,
      email,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      resendAfterSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
      deliveryMode,
      ...(deliveryMode === 'preview' ? { previewCode: code } : {}),
    });
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    cleanupExpired();
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`verify-ip:${clientIp}`, 35, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید.' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const code = sanitizeOtp(req.body?.code);
    if (!email || !code) {
      res.status(400).json({ error: 'ایمیل یا کد تایید معتبر نیست.' });
      return;
    }

    const record = otpStore.get(email);
    if (!record || record.expiresAt <= Date.now()) {
      otpStore.delete(email);
      res.status(400).json({ error: 'اعتبار این کد به پایان رسیده است. لطفاً درخواست کد جدید بدهید.' });
      return;
    }

    if (record.attemptsLeft <= 0) {
      otpStore.delete(email);
      res.status(429).json({ error: 'تعداد تلاش‌های نادرست به پایان رسید. کد جدید دریافت کنید.' });
      return;
    }

    const candidateHash = hashOtp(email, code);
    if (!safeHexEqual(candidateHash, record.codeHash)) {
      record.attemptsLeft -= 1;
      if (record.attemptsLeft <= 0) {
        otpStore.delete(email);
      }
      res.status(400).json({
        error: 'کد وارد شده اشتباه است. لطفاً ایمیل خود را دوباره بررسی کرده و کد ۶ رقمی صحیح را وارد کنید.',
      });
      return;
    }

    otpStore.delete(email);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    verificationStore.set(verificationToken, {
      email,
      expiresAt: Date.now() + VERIFICATION_TTL_MS,
    });

    res.json({ verificationToken, email });
  });

  app.post('/api/auth/complete-registration', (req: Request, res: Response) => {
    cleanupExpired();
    const verificationToken = typeof req.body?.verificationToken === 'string'
      ? req.body.verificationToken.trim()
      : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!verificationToken) {
      res.status(401).json({ error: 'تایید ایمیل انجام نشده است.' });
      return;
    }

    const verification = verificationStore.get(verificationToken);
    if (!verification || verification.expiresAt <= Date.now()) {
      verificationStore.delete(verificationToken);
      res.status(401).json({ error: 'مهلت ثبت نام پایان یافته است. ایمیل را دوباره تایید کنید.' });
      return;
    }

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'نام و نام خانوادگی باید بین ۲ تا ۸۰ کاراکتر باشد.' });
      return;
    }

    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      return;
    }

    const users = readJsonList<StoredUser>(usersPath);
    if (users.some((entry) => entry.email === verification.email)) {
      verificationStore.delete(verificationToken);
      res.status(409).json({ error: 'این ایمیل قبلاً ثبت نام شده است.' });
      return;
    }

    const hasAdmin = users.some((entry) => entry.role === 'admin');
    const isAdmin = configuredAdminEmail
      ? verification.email === configuredAdminEmail
      : !hasAdmin;

    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, passwordSalt);
    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      email: verification.email,
      fullName,
      role: isAdmin ? 'admin' : 'member',
      passwordHash,
      passwordSalt,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    writeJsonList(usersPath, users);
    verificationStore.delete(verificationToken);

    const token = createSession(newUser.id);
    res.status(201).json({ token, user: toPublicUser(newUser) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    cleanupExpired();
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`login-ip:${clientIp}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'تعداد تلاش‌های ورود زیاد است. کمی بعد امتحان کنید.' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'ایمیل و رمز عبور را وارد کنید.' });
      return;
    }

    const users = readJsonList<StoredUser>(usersPath);
    const user = users.find((entry) => entry.email === email);
    if (!user) {
      res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه است.' });
      return;
    }

    const candidateHash = hashPassword(password, user.passwordSalt);
    if (!safeHexEqual(candidateHash, user.passwordHash)) {
      res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه است.' });
      return;
    }

    if (configuredAdminEmail && user.email === configuredAdminEmail && user.role !== 'admin') {
      user.role = 'admin';
      writeJsonList(usersPath, users);
    }

    const token = createSession(user.id);
    res.json({ token, user: toPublicUser(user) });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'دسترسی غیرمجاز است.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    if (token) {
      sessionStore.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/orders', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }
    const orders = readJsonList<StoredOrder>(ordersPath);
    const visibleOrders = user.role === 'admin'
      ? orders
      : orders.filter((entry) => entry.userId === user.id);
    res.json({ orders: visibleOrders });
  });

  app.post('/api/orders', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }

    const serviceType = req.body?.serviceType;
    if (typeof serviceType !== 'string' || !SERVICE_TYPES.includes(serviceType as ServiceType)) {
      res.status(400).json({ error: 'نوع خدمت انتخاب‌شده معتبر نیست.' });
      return;
    }

    const projectType = typeof req.body?.projectType === 'string' ? req.body.projectType.trim() : '';
    const details = typeof req.body?.details === 'string' ? req.body.details.trim() : '';
    const proposedDuration = typeof req.body?.proposedDuration === 'string'
      ? req.body.proposedDuration.trim()
      : '';
    const rawPrice = typeof req.body?.proposedPrice === 'number'
      ? req.body.proposedPrice
      : Number(normalizeDigits(String(req.body?.proposedPrice ?? '')).replace(/[^\d]/g, ''));

    if (projectType.length < 2 || projectType.length > 100) {
      res.status(400).json({ error: 'نوع دقیق پروژه را وارد کنید.' });
      return;
    }
    if (details.length < 10 || details.length > 2000) {
      res.status(400).json({ error: 'جزئیات سفارش باید حداقل ۱۰ کاراکتر باشد.' });
      return;
    }
    if (!Number.isFinite(rawPrice) || rawPrice < 0 || rawPrice > 100_000_000_000) {
      res.status(400).json({ error: 'قیمت پیشنهادی معتبر نیست.' });
      return;
    }
    if (proposedDuration.length < 2 || proposedDuration.length > 60) {
      res.status(400).json({ error: 'مدت زمان پیشنهادی را وارد کنید.' });
      return;
    }

    const orders = readJsonList<StoredOrder>(ordersPath);
    const nowIso = new Date().toISOString();
    const orderId = crypto.randomUUID();
    const code = `ATX-${String(1000 + orders.length + 1)}`;

    const order: StoredOrder = {
      id: orderId,
      code,
      userId: user.id,
      userName: user.fullName,
      userEmail: user.email,
      serviceType: serviceType as ServiceType,
      projectType,
      details,
      proposedPrice: Math.round(rawPrice),
      proposedDuration,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    orders.unshift(order);
    writeJsonList(ordersPath, orders);

    const messages = readJsonList<StoredMessage>(messagesPath);
    const conversationId = `order:${orderId}`;
    const formattedPrice = new Intl.NumberFormat('fa-IR').format(order.proposedPrice);
    const initialMessage: StoredMessage = {
      id: crypto.randomUUID(),
      conversationId,
      orderId,
      customerId: user.id,
      customerName: user.fullName,
      customerEmail: user.email,
      senderId: user.id,
      senderName: user.fullName,
      senderRole: user.role,
      body: `${SERVICE_LABELS[order.serviceType]} | نوع: ${order.projectType}\nجزئیات: ${order.details}\nقیمت پیشنهادی: ${formattedPrice} تومان\nمدت زمان پیشنهادی: ${order.proposedDuration}`,
      createdAt: nowIso,
      seenAt: null,
    };

    messages.push(initialMessage);
    writeJsonList(messagesPath, messages);

    addNotification({
      recipientId: '',
      recipientRole: 'all_admins',
      type: 'order',
      title: `سفارش جدید از ${user.fullName}`,
      body: `${SERVICE_LABELS[order.serviceType]} (${order.projectType}) با پیشنهاد ${formattedPrice} تومان`,
      orderId,
      conversationId,
    });

    addNotification({
      recipientId: user.id,
      recipientRole: user.role,
      type: 'order',
      title: `سفارش ${code} ثبت شد`,
      body: `${SERVICE_LABELS[order.serviceType]} (${order.projectType}) برای تیم ای تی اکس ارسال شد.`,
      orderId,
      conversationId,
    });

    res.status(201).json({ order, conversationId });
  });

  app.patch('/api/orders/:id/status', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'فقط مدیر سایت می‌تواند وضعیت سفارش را تغییر دهد.' });
      return;
    }

    const nextStatus = req.body?.status;
    if (typeof nextStatus !== 'string' || !ORDER_STATUSES.includes(nextStatus as OrderStatus)) {
      res.status(400).json({ error: 'وضعیت انتخاب‌شده معتبر نیست.' });
      return;
    }

    const orders = readJsonList<StoredOrder>(ordersPath);
    const order = orders.find((entry) => entry.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'سفارش یافت نشد.' });
      return;
    }

    order.status = nextStatus as OrderStatus;
    order.updatedAt = new Date().toISOString();
    writeJsonList(ordersPath, orders);

    const statusTextMap: Record<OrderStatus, string> = {
      pending: 'در انتظار بررسی',
      in_progress: 'در حال انجام',
      completed: 'تکمیل شده',
      cancelled: 'لغو شده',
    };

    addNotification({
      recipientId: order.userId,
      recipientRole: 'member',
      type: 'status',
      title: `تغییر وضعیت سفارش ${order.code}`,
      body: `وضعیت سفارش شما به «${statusTextMap[order.status]}» تغییر کرد.`,
      orderId: order.id,
      conversationId: `order:${order.id}`,
    });

    res.json({ order });
  });

  app.get('/api/conversations', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }
    const conversations = buildConversationSummaries(user);
    res.json({ conversations });
  });

  app.get('/api/conversations/:conversationId/messages', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }

    const conversationId = req.params.conversationId;
    const messages = readJsonList<StoredMessage>(messagesPath);
    const thread = messages.filter((entry) => entry.conversationId === conversationId);

    if (thread.length > 0 && user.role !== 'admin' && thread[0].customerId !== user.id) {
      res.status(403).json({ error: 'شما به این گفتگو دسترسی ندارید.' });
      return;
    }

    if (conversationId.startsWith('direct:')) {
      const targetCustomerId = conversationId.slice(7);
      if (user.role !== 'admin' && targetCustomerId !== user.id) {
        res.status(403).json({ error: 'شما به این گفتگو دسترسی ندارید.' });
        return;
      }
    }

    thread.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    res.json({ messages: thread });
  });

  app.post('/api/conversations/:conversationId/messages', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }

    const conversationId = req.params.conversationId;
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    if (!body || body.length > 2000) {
      res.status(400).json({ error: 'متن پیام را به‌درستی وارد کنید.' });
      return;
    }

    const users = readJsonList<StoredUser>(usersPath);
    const orders = readJsonList<StoredOrder>(ordersPath);
    let customer: StoredUser | undefined;
    let orderId: string | null = null;

    if (conversationId.startsWith('order:')) {
      orderId = conversationId.slice(6);
      const order = orders.find((entry) => entry.id === orderId);
      if (!order) {
        res.status(404).json({ error: 'سفارش مربوط به این گفتگو یافت نشد.' });
        return;
      }
      if (user.role !== 'admin' && order.userId !== user.id) {
        res.status(403).json({ error: 'شما مجاز به ارسال پیام در این سفارش نیستید.' });
        return;
      }
      customer = users.find((entry) => entry.id === order.userId);
    } else if (conversationId.startsWith('direct:')) {
      const targetCustomerId = conversationId.slice(7);
      if (user.role !== 'admin' && targetCustomerId !== user.id) {
        res.status(403).json({ error: 'شما مجاز به ارسال پیام در این گفتگو نیستید.' });
        return;
      }
      customer = users.find((entry) => entry.id === targetCustomerId);
    } else {
      res.status(400).json({ error: 'شناسه گفتگو معتبر نیست.' });
      return;
    }

    if (!customer) {
      res.status(404).json({ error: 'کاربر مقصد یافت نشد.' });
      return;
    }

    const messages = readJsonList<StoredMessage>(messagesPath);
    const newMessage: StoredMessage = {
      id: crypto.randomUUID(),
      conversationId,
      orderId,
      customerId: customer.id,
      customerName: customer.fullName,
      customerEmail: customer.email,
      senderId: user.id,
      senderName: user.fullName,
      senderRole: user.role,
      body,
      createdAt: new Date().toISOString(),
      seenAt: null,
    };

    messages.push(newMessage);
    writeJsonList(messagesPath, messages);

    const preview = body.length > 90 ? `${body.slice(0, 90)}...` : body;
    if (user.role === 'admin') {
      addNotification({
        recipientId: customer.id,
        recipientRole: 'member',
        type: 'message',
        title: `پاسخ جدید از ${user.fullName}`,
        body: preview,
        orderId,
        conversationId,
      });
    } else {
      addNotification({
        recipientId: '',
        recipientRole: 'all_admins',
        type: 'message',
        title: `پیام جدید از ${user.fullName}`,
        body: preview,
        orderId,
        conversationId,
      });
    }

    res.status(201).json({ message: newMessage });
  });

  app.post('/api/conversations/:conversationId/seen', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }

    const conversationId = req.params.conversationId;
    const messages = readJsonList<StoredMessage>(messagesPath);
    const threadSample = messages.find((entry) => entry.conversationId === conversationId);

    if (threadSample && user.role !== 'admin' && threadSample.customerId !== user.id) {
      res.status(403).json({ error: 'دسترسی غیرمجاز است.' });
      return;
    }

    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    for (const message of messages) {
      if (message.conversationId === conversationId && message.senderId !== user.id && !message.seenAt) {
        message.seenAt = nowIso;
        updatedCount += 1;
      }
    }
    if (updatedCount > 0) {
      writeJsonList(messagesPath, messages);
    }

    const notifications = readJsonList<StoredNotification>(notificationsPath);
    let notificationChanged = false;
    for (const notification of notifications) {
      if (
        notification.conversationId === conversationId
        && isNotificationForUser(notification, user)
        && !notification.read
      ) {
        notification.read = true;
        notificationChanged = true;
      }
    }
    if (notificationChanged) {
      writeJsonList(notificationsPath, notifications);
    }

    res.json({ updatedCount, seenAt: nowIso });
  });

  app.get('/api/notifications', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }
    const all = readJsonList<StoredNotification>(notificationsPath);
    const mine = all.filter((entry) => isNotificationForUser(entry, user));
    const unreadCount = mine.filter((entry) => !entry.read).length;
    res.json({ notifications: mine, unreadCount });
  });

  app.post('/api/notifications/read-all', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }
    const all = readJsonList<StoredNotification>(notificationsPath);
    let changed = false;
    for (const entry of all) {
      if (isNotificationForUser(entry, user) && !entry.read) {
        entry.read = true;
        changed = true;
      }
    }
    if (changed) {
      writeJsonList(notificationsPath, all);
    }
    res.json({ ok: true });
  });

  app.post('/api/notifications/:id/read', (req: Request, res: Response) => {
    const user = resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
      return;
    }
    const all = readJsonList<StoredNotification>(notificationsPath);
    const target = all.find((entry) => entry.id === req.params.id && isNotificationForUser(entry, user));
    if (!target) {
      res.status(404).json({ error: 'اعلان یافت نشد.' });
      return;
    }
    target.read = true;
    writeJsonList(notificationsPath, all);
    res.json({ notification: target });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'ساختار درخواست نامعتبر است.' });
      return;
    }
    res.status(500).json({ error: 'خطای داخلی سرور رخ داد.' });
  });

  return app;
}
