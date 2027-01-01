import { useMemo, useState, type FormEvent } from 'react';
import { RefreshCcw, Search } from 'lucide-react';
import type { RefillRequest, RefillStatus, SmmOrder, UserAccount } from '../../types/smm';
import { formatDateTime } from '../../lib/storage';
import { RefillStatusText } from '../StatusText';

interface RefillViewProps {
  user: UserAccount;
  orders: SmmOrder[];
  refills: RefillRequest[];
  onRequestRefill: (orderId: string, note?: string) => string | null;
}

export function RefillView({ user, orders, refills, onRequestRefill }: RefillViewProps) {
  const [orderIdInput, setOrderIdInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RefillStatus | 'All'>('All');

  const userOrders = useMemo(
    () => orders.filter((o) => o.userId === user.id),
    [orders, user.id],
  );
  const userRefills = useMemo(
    () => refills.filter((r) => r.userId === user.id),
    [refills, user.id],
  );
  const completedOrders = useMemo(
    () => userOrders.filter((o) => o.status === 'Completed'),
    [userOrders],
  );

  const filteredRefills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return userRefills.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.orderId.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q)
      );
    });
  }, [userRefills, search, statusFilter]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = orderIdInput.trim();
    if (!clean) {
      setError('Enter an Order ID to request a refill.');
      return;
    }
    const err = onRequestRefill(clean, noteInput.trim() || undefined);
    if (err) {
      setError(err);
      return;
    }
    setOrderIdInput('');
    setNoteInput('');
  };

  return (
    <div className="space-y-6">
      <section
        className="rounded-2xl p-5 sm:p-6 text-white shadow-xl"
        style={{ background: 'var(--app-hero)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-200">
              <RefreshCcw className="h-4 w-4" />
              <span>Drop Protection</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">Refill Requests</h2>
            <p className="text-xs sm:text-sm text-white/85">
              Request automatic refills for eligible completed orders directly from here.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-black/25 border border-white/20">
              <div className="text-[10px] uppercase text-white/75">Total Refills</div>
              <div className="font-mono text-lg font-bold text-amber-300 tabular-nums">
                {userRefills.length}
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-black/25 border border-white/20">
              <div className="text-[10px] uppercase text-white/75">Completed Orders</div>
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {completedOrders.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6 items-start">
        <form onSubmit={handleSubmit} className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold">Request a Refill</h3>
            <p className="text-xs rm-muted mt-0.5">
              Enter your completed Order ID. Duplicate pending refill requests are prevented automatically.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="refill-order-id" className="block text-xs font-medium rm-muted">
              Order ID
            </label>
            <input
              id="refill-order-id"
              type="text"
              value={orderIdInput}
              onChange={(e) => {
                setOrderIdInput(e.target.value);
                setError(null);
              }}
              placeholder="e.g. ORD-4830"
              className="w-full h-10 px-3 rounded-lg rm-input text-sm font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="refill-note" className="block text-xs font-medium rm-muted">
              Optional Note
            </label>
            <textarea
              id="refill-note"
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Mention approximate drop count if helpful…"
              className="w-full p-3 rounded-lg rm-input text-sm resize-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <button
            type="submit"
            className="w-full h-10 rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            Submit Refill Request
          </button>

          {completedOrders.length > 0 && (
            <div className="pt-3 border-t rm-divider space-y-2">
              <div className="text-xs font-semibold rm-muted">Quick pick completed order</div>
              <div className="flex flex-wrap gap-1.5">
                {completedOrders.slice(0, 6).map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => {
                      setOrderIdInput(ord.id);
                      setError(null);
                    }}
                    className="px-2.5 py-1 rounded-lg border rm-divider font-mono text-xs rm-row"
                  >
                    {ord.id}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        <div className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-base font-bold">Refill History</h3>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 rm-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID or service…"
                  className="h-9 pl-8 pr-3 rounded-lg rm-input text-xs w-44 sm:w-52"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as RefillStatus | 'All')}
                className="h-9 px-2.5 rounded-lg rm-input text-xs"
              >
                <option value="All">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          {filteredRefills.length === 0 ? (
            <div className="rounded-xl border border-dashed rm-divider p-8 text-center text-sm rm-muted">
              No refill requests yet. Eligible completed orders can be refilled here anytime.
            </div>
          ) : (
            <div className="overflow-x-auto border rm-divider rounded-xl">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b rm-divider bg-black/15">
                    <th className="py-2.5 px-3.5 font-semibold">Refill ID</th>
                    <th className="py-2.5 px-3.5 font-semibold">Order</th>
                    <th className="py-2.5 px-3.5 font-semibold">Service</th>
                    <th className="py-2.5 px-3.5 font-semibold">Status</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y rm-divider">
                  {filteredRefills.map((req) => (
                    <tr key={req.id} className="rm-row">
                      <td className="py-2.5 px-3.5 font-mono font-medium whitespace-nowrap">
                        {req.id}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono whitespace-nowrap">
                        {req.orderId}
                      </td>
                      <td className="py-2.5 px-3.5 max-w-[220px] truncate">
                        {req.serviceName}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <RefillStatusText status={req.status} />
                      </td>
                      <td className="py-2.5 px-3.5 text-right rm-muted whitespace-nowrap">
                        {formatDateTime(req.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
