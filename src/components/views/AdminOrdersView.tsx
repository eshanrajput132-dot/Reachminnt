import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { OrderStatus, SmmOrder } from '../../types/smm';
import { formatCurrency, formatDateTime, formatNumber, formatRate } from '../../lib/storage';
import { StatusText } from '../StatusText';

interface AdminOrdersViewProps {
  orders: SmmOrder[];
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
}

const ALL_STATUSES: OrderStatus[] = [
  'Pending',
  'Processing',
  'In Progress',
  'Completed',
  'Canceled',
];

export function AdminOrdersView({
  orders,
  onUpdateStatus,
}: AdminOrdersViewProps) {
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.userEmail.toLowerCase().includes(q) ||
        order.serviceName.toLowerCase().includes(q) ||
        order.link.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...ALL_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-[image:var(--app-tab-active)] border-transparent text-[var(--app-tab-active-text)] font-semibold'
                  : 'bg-[var(--app-surface-alt)] border-[var(--app-border)] text-[var(--app-text-muted)] hover:border-white/30'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="h-4 w-4 text-[var(--app-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order or user…"
            aria-label="Search orders queue"
            className="w-full h-10 pl-9 pr-3 rm-input rounded-lg text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      <p className="text-xs text-[var(--app-text-muted)]">
        Changing an order to Canceled automatically refunds the charge in ₹ INR to the customer&apos;s wallet balance.
      </p>

      <div className="rm-surface rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                <th className="py-3 px-4 whitespace-nowrap">Order</th>
                <th className="py-3 px-4 whitespace-nowrap">Customer</th>
                <th className="py-3 px-4">Service & Target</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Qty</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Charge (₹)</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-[var(--app-text-muted)]">
                    No orders match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => (
                  <tr key={order.id} className="rm-row">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[var(--app-text)]">
                        {order.id}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                        {formatDateTime(order.createdAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                      {order.userEmail}
                    </td>
                    <td className="py-3.5 px-4 min-w-[220px] max-w-[320px]">
                      <div className="font-medium text-[var(--app-text)] truncate">
                        {order.serviceName}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--app-text-muted)] font-mono truncate">
                        {formatRate(order.rateAtOrder)}/1K · {order.link}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[var(--app-text)] whitespace-nowrap">
                      {formatNumber(order.quantity)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[var(--app-highlight)] whitespace-nowrap">
                      {formatCurrency(order.charge)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusText status={order.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          onUpdateStatus(order.id, e.target.value as OrderStatus)
                        }
                        aria-label={`Status for order ${order.id}`}
                        className="h-9 px-2.5 rm-input rounded-md text-xs text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
