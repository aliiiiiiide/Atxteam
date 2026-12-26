import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCheck,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import type { AuthUser } from '../types/auth';
import type { ChatMessage, ConversationSummary } from '../types/portal';
import { formatDateTime, formatMessageTime } from '../utils/authLogic';

interface MessagesViewProps {
  user: AuthUser;
  conversations: ConversationSummary[];
  selectedConversationId: string | null;
  messages: ChatMessage[];
  onSelectConversation: (conversationId: string) => void;
  onStartDirectChat: () => void;
  onSendMessage: (conversationId: string, body: string) => Promise<void>;
}

export function MessagesView({
  user,
  conversations,
  selectedConversationId,
  messages,
  onSelectConversation,
  onStartDirectChat,
  onSendMessage,
}: MessagesViewProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeConversation = conversations.find(
    (entry) => entry.conversationId === selectedConversationId,
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedConversationId]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedConversationId) {
      return;
    }
    const text = draft.trim();
    if (!text) {
      return;
    }
    setError(null);
    setSending(true);
    try {
      await onSendMessage(selectedConversationId, text);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ارسال پیام انجام نشد.');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="space-y-5 panel-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">پیام‌ها</h1>
          <p className="text-sm text-slate-500">
            گفتگوی مستقیم با نمایش وضعیت سین شدن پیام‌ها
          </p>
        </div>

        {user.role === 'member' && (
          <button
            type="button"
            onClick={onStartDirectChat}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:border-[#1d4ed8]/40 hover:text-[#1d4ed8] whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            <span>پیام مستقیم به مدیر</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-h-[540px]">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-slate-200/80 divide-y divide-slate-100 max-h-[260px] lg:max-h-[600px] overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-slate-500">
              هنوز گفتگویی شروع نشده است.
            </div>
          ) : (
            conversations.map((item) => {
              const isSelected = item.conversationId === selectedConversationId;
              return (
                <button
                  key={item.conversationId}
                  type="button"
                  onClick={() => onSelectConversation(item.conversationId)}
                  className={`w-full px-4 py-3.5 text-right transition-colors ${
                    isSelected ? 'bg-[#eff6ff]/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-sm truncate ${isSelected ? 'font-bold text-[#1d4ed8]' : 'font-semibold text-slate-900'}`}>
                      {user.role === 'admin' ? item.customerName : item.orderTitle}
                    </span>
                    {item.unreadCount > 0 && (
                      <span className="font-mono text-xs font-semibold text-[#1d4ed8] tabular-nums shrink-0">
                        {item.unreadCount}
                      </span>
                    )}
                  </div>
                  {user.role === 'admin' && (
                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                      {item.orderTitle}
                    </div>
                  )}
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-600 truncate">
                      {item.lastMessage}
                    </p>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      {formatDateTime(item.lastMessageAt)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </aside>

        <div className="lg:col-span-8 flex flex-col min-h-[420px]">
          {!selectedConversationId ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700">
                یک گفتگو را انتخاب کنید یا پیام مستقیم بفرستید.
              </p>
              {user.role === 'member' && (
                <button
                  type="button"
                  onClick={onStartDirectChat}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1d4ed8] px-4 text-sm font-medium text-white hover:bg-[#1e40af] transition-colors whitespace-nowrap"
                >
                  <span>شروع گفتگو با تیم</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/40">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 truncate">
                    {activeConversation
                      ? (user.role === 'admin'
                        ? `${activeConversation.customerName} — ${activeConversation.orderTitle}`
                        : activeConversation.orderTitle)
                      : 'گفتگوی مستقیم با تیم ای تی اکس'}
                  </h2>
                  {activeConversation && user.role === 'admin' && (
                    <p dir="ltr" className="text-xs text-slate-500 text-right truncate">
                      {activeConversation.customerEmail}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 max-h-[420px]">
                {messages.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-400">
                    اولین پیام خود را بنویسید.
                  </div>
                ) : (
                  messages.map((message) => {
                    const isMine = message.senderId === user.id;
                    return (
                      <div
                        key={message.id}
                        className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-6 whitespace-pre-wrap break-words ${
                            isMine
                              ? 'bg-[#1d4ed8] text-white'
                              : 'bg-slate-100 text-slate-900'
                          }`}
                        >
                          {!isMine && (
                            <div className="mb-1 text-[11px] font-semibold text-slate-600">
                              {message.senderName}
                            </div>
                          )}
                          <p>{message.body}</p>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 px-1 text-[11px] text-slate-400 tabular-nums">
                          <span>{formatMessageTime(message.createdAt)}</span>
                          {isMine && (
                            message.seenAt ? (
                              <span className="inline-flex items-center gap-0.5 font-medium text-[#1d4ed8]">
                                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>سین شد</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-slate-400">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>ارسال شده</span>
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSubmit} className="border-t border-slate-100 p-3.5 space-y-2 bg-white">
                {error && (
                  <p role="alert" className="text-xs text-red-700 px-1">
                    {error}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <label htmlFor="chat-draft" className="sr-only">
                    متن پیام
                  </label>
                  <input
                    id="chat-draft"
                    type="text"
                    placeholder="پیام خود را بنویسید..."
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    disabled={sending}
                    className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="ارسال پیام"
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 text-sm font-medium text-white transition-colors hover:bg-[#1e40af] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">ارسال</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
