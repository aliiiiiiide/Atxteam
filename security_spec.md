# Security Specification — ATX Team Portal

## Data Invariants

1. Users can only read and update their own `/users/{userId}` document (admins can read all). Non-admins cannot assign `role: "admin"` or mutate `role`, `uid`, `email`, or `createdAt`.
2. `/admins/{userId}` is strictly read-only from client SDKs (`allow write: if false`).
3. Every `/orders/{orderId}` must have `userId == request.auth.uid`, `status == "pending"`, `proposedPrice > 0`, and server `request.time` timestamps on creation. Only verified admins may update `status` and `updatedAt`.
4. Every `/conversations/{conversationId}` referencing an `orderId` must verify the order exists via `existsAfter()`. Customers may only read/list/create/update conversations where `customerId == request.auth.uid`.
5. Every `/conversations/{conversationId}/messages/{messageId}` is gated by its parent conversation via `get()` / `getAfter()`. Messages require `senderId == request.auth.uid`, `seenAt == null`, `createdAt == request.time`, matching `senderRole`, and atomic parent `updatedAt == request.time`. Only the opposite participant can stamp `seenAt == request.time` once.
6. Every `/notifications/{notificationId}` is strictly isolated to its `recipientId` (or verified admins when `recipientRole == "all_admins"`). Creation requires `senderId == request.auth.uid`, `read == false`, and `createdAt == request.time`. Updates may only flip `read` to `true`.
7. All document IDs match `^[a-zA-Z0-9_\-]+$` with maximum length 128. Every string has an explicit size bound.

## Dirty Dozen Adversarial Payloads

1. **Self-assigned Admin Role**: Create `/users/u1` with `{ role: "admin", ... }` as non-admin email → `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Create `/orders/o1` with extra field `isApproved: true` → `PERMISSION_DENIED`.
3. **Email Spoofing**: Claim `email: "lysmyy05@gmail.com"` with `email_verified: false` to list all orders → `PERMISSION_DENIED`.
4. **PII Cross-Read**: User `u2` calls `get` on `/users/u1` → `PERMISSION_DENIED`.
5. **Blanket List Scraping**: User `u2` runs unfiltered `list` on `/orders` → `PERMISSION_DENIED`.
6. **Status Shortcutting**: Customer creates `/orders/o2` with `status: "completed"` → `PERMISSION_DENIED`.
7. **Non-Admin Status Tampering**: Customer updates `/orders/o1` setting `status: "in_progress"` → `PERMISSION_DENIED`.
8. **ID Poisoning**: Create `/orders/` with a 1500-char ID or invalid characters `a:b/c` → `PERMISSION_DENIED`.
9. **Value Poisoning**: Update `/orders/o1` with `status: 123` or 1MB `details` string → `PERMISSION_DENIED`.
10. **Forged Message Sender / Seen**: User `u1` creates message with `senderId: "u2"` or `seenAt: request.time` → `PERMISSION_DENIED`.
11. **Self-Seen Manipulation**: Sender `u1` updates their own message to stamp `seenAt: request.time` → `PERMISSION_DENIED`.
12. **Orphaned Message Write**: Create message inside `/conversations/nonexistent/messages/m1` without parent conversation → `PERMISSION_DENIED`.
