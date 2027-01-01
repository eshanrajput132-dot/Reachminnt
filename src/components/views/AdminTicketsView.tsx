import { useMemo, useState, type FormEvent } from 'react';
import {
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { SupportTicket, TicketStatus } from '../../types/smm';
import { formatDateTime } from '../../lib/storage';
import { TicketStatusText } from '../StatusText';

interface AdminTicketsViewProps {
  tickets: SupportTicket[];
  onReplyTicket: (ticketId: string, text: string) => void;
  onUpdateStatus: (ticketId: string, status: TicketStatus) => void;
}

const STATUS_OPTIONS: TicketStatus[] = ['Open', 'Answered', 'Closed'];
const FILTER_OPTIONS: Array<TicketStatus | 'All'> = [
  'All',
  'Open',
  'Answered',
  'Closed',
];

export function AdminTicketsView({
  tickets,
  onReplyTicket,
  onUpdateStatus,
}: AdminTicketsViewProps) {
  const [filter, setFilter] = useState<TicketStatus | 'All'>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    tickets[0]?.id ?? null,
  );
  const [replyText, setReplyText] = useState('');

  const sortedTickets = useMemo(
    () =>
      [...tickets].sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
    [tickets],
  );

  const openCount = useMemo(
    () => tickets.filter((t) => t.status === 'Open').length,
    [tickets],
  );
  const answeredCount = useMemo(
    () => tickets.filter((t) => t.status === 'Answered').length,
    [tickets],
  );
  const closedCount = useMemo(
    () => tickets.filter((t) => t.status === 'Closed').length,
    [tickets],
  );

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedTickets.filter((t) => {
      if (filter !== 'All' && t.status !== filter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.userEmail.toLowerCase().includes(q) ||
        t.userName.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        (t.orderRef?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sortedTickets, filter, search]);

  const activeTicket = useMemo(() => {
    const found = sortedTickets.find((t) => t.id === selectedId);
    if (found) return found;
    return filteredTickets[0] ?? null;
  }, [sortedTickets, filteredTickets, selectedId]);

  const handleSendReply = (e: FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    onReplyTicket(activeTicket.id, replyText.trim());
    setReplyText('');
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className="rounded-2xl p-5 text-white shadow-lg"
          style={{ background: 'var(--app-kpi-4)' }}
        >
          <div className="text-xs font-medium text-white/85">Open Tickets</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {openCount}
          </div>
        </div>
        <div
          className="rounded-2xl p-5 text-white shadow-lg"
          style={{ background: 'var(--app-kpi-2)' }}
        >
          <div className="text-xs font-medium text-white/85">Answered</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {answeredCount}
          </div>
        </div>
        <div
          className="rounded-2xl p-5 text-white shadow-lg"
          style={{ background: 'var(--app-kpi-3)' }}
        >
          <div className="text-xs font-medium text-white/85">Closed</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {closedCount}
          </div>
        </div>
      </div>

      {/* Main Split Queue */}
      <section className="rm-surface rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b rm-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 rm-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, email, subject, order ref…"
              className="w-full h-9 pl-9 pr-3 rm-input rounded-lg text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFilter(opt)}
                  className="h-8 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--app-tab-active)' : 'transparent',
                    borderColor: active ? 'var(--app-accent)' : 'var(--app-border)',
                    color: active ? 'var(--app-tab-active-text)' : 'var(--app-text-muted)',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {sortedTickets.length === 0 ? (
          <div className="p-12 text-center">
            <MessageSquare className="h-8 w-8 mx-auto rm-muted opacity-60" />
            <p className="mt-3 text-sm font-medium">No user tickets yet</p>
            <p className="mt-1 text-xs rm-muted">
              When users submit support tickets from their panel, they will appear here for you to reply.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] divide-y lg:divide-y-0 lg:divide-x rm-divider">
            {/* Ticket List */}
            <div className="max-h-[540px] overflow-y-auto divide-y rm-divider">
              {filteredTickets.length === 0 ? (
                <div className="p-6 text-xs rm-muted text-center">
                  No matching tickets.
                </div>
              ) : (
                filteredTickets.map((t) => {
                  const selected = activeTicket?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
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
                      <div className="mt-1 text-xs rm-muted truncate">
                        {t.userName} · {t.userEmail}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] rm-muted">
                        <span>{t.category}</span>
                        <span className="font-mono tabular-nums">
                          {formatDateTime(t.updatedAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Thread & Admin Reply */}
            <div className="flex flex-col min-h-[420px]">
              {activeTicket ? (
                <>
                  <div className="p-4 sm:p-5 border-b rm-divider flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs rm-muted">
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
                      <div className="mt-0.5 text-xs rm-muted">
                        From {activeTicket.userName} ({activeTicket.userEmail})
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label htmlFor="admin-ticket-status" className="text-xs rm-muted">
                        Status
                      </label>
                      <select
                        id="admin-ticket-status"
                        value={activeTicket.status}
                        onChange={(e) =>
                          onUpdateStatus(
                            activeTicket.id,
                            e.target.value as TicketStatus,
                          )
                        }
                        className="h-9 px-2.5 rm-input rounded-lg text-xs font-medium"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto max-h-[390px]">
                    {activeTicket.messages.map((msg) => {
                      const isAdmin = msg.senderRole === 'admin';
                      return (
                        <div
                          key={msg.id}
                          className={`rounded-xl p-3.5 border ${
                            isAdmin ? 'ml-0 sm:ml-8' : 'mr-0 sm:mr-8'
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
                              <span>{isAdmin ? 'Admin Reply' : msg.senderName}</span>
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
                    className="p-4 border-t rm-divider space-y-2"
                  >
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write your reply to the user. Sending will mark this ticket Answered."
                      className="w-full px-3 py-2.5 rm-input rounded-lg text-sm resize-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] rm-muted">
                        Replying automatically updates ticket status to Answered.
                      </span>
                      <button
                        type="submit"
                        disabled={!replyText.trim()}
                        className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg disabled:opacity-40"
                        style={{
                          background: 'var(--app-cta-bg)',
                          color: 'var(--app-cta-text)',
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Send admin reply</span>
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-8 text-xs rm-muted">
                  Select a ticket from the list to reply.
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
