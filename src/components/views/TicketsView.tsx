import { useMemo, useState, type FormEvent } from 'react';
import {
  LifeBuoy,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import type {
  SupportTicket,
  TicketCategory,
  TicketStatus,
  UserAccount,
} from '../../types/smm';
import { formatDateTime } from '../../lib/storage';
import { TicketStatusText } from '../StatusText';

interface TicketsViewProps {
  user: UserAccount;
  tickets: SupportTicket[];
  onCreateTicket: (payload: {
    subject: string;
    category: TicketCategory;
    orderRef?: string;
    message: string;
  }) => string | null;
  onReplyTicket: (ticketId: string, text: string) => void;
}

const CATEGORIES: TicketCategory[] = [
  'Order Issue',
  'UPI Deposit',
  'Refill / Drop',
  'Account',
  'Other',
];

const STATUS_FILTERS: Array<TicketStatus | 'All'> = [
  'All',
  'Open',
  'Answered',
  'Closed',
];

export function TicketsView({
  user,
  tickets,
  onCreateTicket,
  onReplyTicket,
}: TicketsViewProps) {
  const myTickets = useMemo(
    () =>
      tickets
        .filter((t) => t.userId === user.id)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        ),
    [tickets, user.id],
  );

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Order Issue');
  const [orderRef, setOrderRef] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [filter, setFilter] = useState<TicketStatus | 'All'>('All');
  const [selectedId, setSelectedId] = useState<string | null>(
    myTickets[0]?.id ?? null,
  );
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);

  const filteredTickets = useMemo(() => {
    if (filter === 'All') return myTickets;
    return myTickets.filter((t) => t.status === filter);
  }, [myTickets, filter]);

  const activeTicket = useMemo(() => {
    const found = myTickets.find((t) => t.id === selectedId);
    if (found) return found;
    return filteredTickets[0] ?? null;
  }, [myTickets, filteredTickets, selectedId]);

  const openCount = myTickets.filter((t) => t.status === 'Open').length;
  const answeredCount = myTickets.filter((t) => t.status === 'Answered').length;

  const handleSubmitNew = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (subject.trim().length < 4) {
      setFormError('Enter a short subject (at least 4 characters).');
      return;
    }
    if (message.trim().length < 8) {
      setFormError('Describe your issue (at least 8 characters).');
      return;
    }

    const createdId = onCreateTicket({
      subject: subject.trim(),
      category,
      orderRef: orderRef.trim() || undefined,
      message: message.trim(),
    });

    if (createdId) {
      setSubject('');
      setOrderRef('');
      setMessage('');
      setCategory('Order Issue');
      setFilter('All');
      setSelectedId(createdId);
    }
  };

  const handleSendReply = (e: FormEvent) => {
    e.preventDefault();
    setReplyError(null);
    if (!activeTicket) return;
    if (replyText.trim().length < 2) {
      setReplyError('Write a reply before sending.');
      return;
    }
    onReplyTicket(activeTicket.id, replyText.trim());
    setReplyText('');
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className="rounded-2xl p-5 text-white shadow-lg"
          style={{ background: 'var(--app-kpi-1)' }}
        >
          <div className="text-xs font-medium text-white/80">Total Tickets</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {myTickets.length}
          </div>
        </div>
        <div
          className="rounded-2xl p-5 text-white shadow-lg"
          style={{ background: 'var(--app-kpi-2)' }}
        >
          <div className="text-xs font-medium text-white/80">Open</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {openCount}
          </div>
        </div>
        <div
          className="rounded-2xl p-5 text-white shadow-lg"
          style={{ background: 'var(--app-kpi-3)' }}
        >
          <div className="text-xs font-medium text-white/80">Answered</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {answeredCount}
          </div>
        </div>
      </div>

      {/* Create Ticket Form */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <Plus className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
          <div>
            <h2 className="text-base font-semibold">Create Support Ticket</h2>
            <p className="text-xs rm-muted">
              Send a message directly to the admin team for order, refill, or UPI deposit help.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitNew} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label
                htmlFor="ticket-category"
                className="block text-xs font-medium rm-muted mb-1.5"
              >
                Category
              </label>
              <select
                id="ticket-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="w-full h-10 px-3 rm-input rounded-lg text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-1">
              <label
                htmlFor="ticket-subject"
                className="block text-xs font-medium rm-muted mb-1.5"
              >
                Subject
              </label>
              <input
                id="ticket-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Order stuck / UTR not added"
                className="w-full h-10 px-3 rm-input rounded-lg text-sm"
              />
            </div>
            <div className="sm:col-span-1">
              <label
                htmlFor="ticket-order-ref"
                className="block text-xs font-medium rm-muted mb-1.5"
              >
                Order ID / UTR (optional)
              </label>
              <input
                id="ticket-order-ref"
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="ORD-4821 or 12-digit UTR"
                className="w-full h-10 px-3 rm-input rounded-lg text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ticket-message"
              className="block text-xs font-medium rm-muted mb-1.5"
            >
              Message
            </label>
            <textarea
              id="ticket-message"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Explain your problem clearly so support can resolve it quickly."
              className="w-full px-3 py-2.5 rm-input rounded-lg text-sm resize-y"
            />
          </div>

          {formError && <p className="text-xs text-rose-400">{formError}</p>}

          <button
            type="submit"
            className="h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold rounded-lg transition-opacity hover:opacity-90"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            <Send className="h-3.5 w-3.5" />
            <span>Submit ticket</span>
          </button>
        </form>
      </section>

      {/* Ticket List & Conversation Thread */}
      <section className="rm-surface rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b rm-divider flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
            <h2 className="text-base font-semibold">My Tickets</h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((st) => {
              const active = filter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className="h-8 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--app-tab-active)' : 'transparent',
                    borderColor: active ? 'var(--app-accent)' : 'var(--app-border)',
                    color: active ? 'var(--app-tab-active-text)' : 'var(--app-text-muted)',
                  }}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {myTickets.length === 0 ? (
          <div className="p-10 text-center">
            <MessageSquare className="h-8 w-8 mx-auto rm-muted opacity-60" />
            <p className="mt-3 text-sm font-medium">No support tickets yet</p>
            <p className="mt-1 text-xs rm-muted">
              Submit a ticket above if you have an issue with an order, refill, or UPI deposit.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] divide-y lg:divide-y-0 lg:divide-x rm-divider">
            {/* Left Ticket List */}
            <div className="max-h-[460px] overflow-y-auto divide-y rm-divider">
              {filteredTickets.length === 0 ? (
                <div className="p-6 text-xs rm-muted text-center">
                  No tickets match this filter.
                </div>
              ) : (
                filteredTickets.map((t) => {
                  const selected = activeTicket?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(t.id);
                        setReplyError(null);
                      }}
                      className="w-full text-left p-4 transition-colors rm-row"
                      style={
                        selected
                          ? { backgroundColor: 'var(--app-accent-soft)' }
                          : undefined
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs rm-muted tabular-nums">
                          {t.id}
                        </span>
                        <TicketStatusText status={t.status} />
                      </div>
                      <div className="mt-1 text-sm font-semibold truncate">
                        {t.subject}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] rm-muted">
                        <span className="truncate">{t.category}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {t.messages.length} msg
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Conversation Thread */}
            <div className="flex flex-col min-h-[380px]">
              {activeTicket ? (
                <>
                  <div className="p-4 sm:p-5 border-b rm-divider flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs rm-muted">
                        <span className="font-mono tabular-nums">{activeTicket.id}</span>
                        <span>·</span>
                        <span>{activeTicket.category}</span>
                        {activeTicket.orderRef && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{activeTicket.orderRef}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-base font-semibold">
                        {activeTicket.subject}
                      </h3>
                    </div>
                    <TicketStatusText status={activeTicket.status} />
                  </div>

                  <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto max-h-[360px]">
                    {activeTicket.messages.map((msg) => {
                      const isAdmin = msg.senderRole === 'admin';
                      return (
                        <div
                          key={msg.id}
                          className={`rounded-xl p-3.5 border ${
                            isAdmin ? 'mr-0 sm:mr-8' : 'ml-0 sm:ml-8'
                          }`}
                          style={{
                            backgroundColor: isAdmin
                              ? 'var(--app-accent-soft)'
                              : 'var(--app-surface-alt)',
                            borderColor: isAdmin
                              ? 'var(--app-accent)'
                              : 'var(--app-border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              {isAdmin ? (
                                <ShieldCheck
                                  className="h-3.5 w-3.5"
                                  style={{ color: 'var(--app-accent-text)' }}
                                />
                              ) : (
                                <User className="h-3.5 w-3.5 rm-muted" />
                              )}
                              <span>{isAdmin ? 'Support Team' : msg.senderName}</span>
                            </span>
                            <span className="font-mono text-[11px] rm-muted tabular-nums">
                              {formatDateTime(msg.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm whitespace-pre-wrap leading-relaxed">
                            {msg.text}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleSendReply}
                    className="p-4 border-t rm-divider space-y-2.5"
                  >
                    <div className="flex items-end gap-2.5">
                      <textarea
                        rows={2}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={
                          activeTicket.status === 'Closed'
                            ? 'Send a follow-up reply to reopen this ticket…'
                            : 'Write a reply to support…'
                        }
                        className="flex-1 px-3 py-2 rm-input rounded-lg text-sm resize-none"
                      />
                      <button
                        type="submit"
                        disabled={!replyText.trim()}
                        className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg disabled:opacity-40 shrink-0"
                        style={{
                          background: 'var(--app-cta-bg)',
                          color: 'var(--app-cta-text)',
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Reply</span>
                      </button>
                    </div>
                    {replyError && (
                      <p className="text-xs text-rose-400">{replyError}</p>
                    )}
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-8 text-xs rm-muted">
                  Select a ticket to view messages.
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
