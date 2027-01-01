import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { OrderStatus, SmmOrder } from '../../types/smm';
import { formatCurrency, formatDateTime, formatNumber } from '../../lib/storage';
import { StatusText } from '../StatusText';

interface OrdersViewProps {
  orders: SmmOrder[];
  userId: string;
  onReorder: (serviceId: string) => void;
  onGoToNewOrder: () => void;
}

const STATUS_FILTERS: Array<OrderStatus | 'All'> = [
  'All',
  'Pending',
  'Processing',
  'In Progress',
  'Completed',
  'Canceled',
];

export function OrdersView({
  orders,
  userId,
  onReorder,
  onGoToNewOrder,
}: OrdersViewProps) {
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [search, setSearch] = useState('');

  const myOrders = useMemo(
    () => orders.filter((o) => o.userId === userId),
    [orders, userId],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myOrders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.serviceName.toLowerCase().includes(q) ||
        order.link.toLowerCase().includes(q)
      );
    });
  }, [myOrders, statusFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((st) => (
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
            placeholder="Search order ID or link…"
            aria-label="Search orders"
            className="w-full h-10 pl-9 pr-3 rm-input rounded-lg text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="rm-surface rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                <th className="py-3 px-4 whitespace-nowrap">Order</th>
                <th className="py-3 px-4">Service & Target</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Qty</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Charge (₹)</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
              {myOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center">
                    <p className="text-sm text-[var(--app-text-muted)]">
                      You have not placed any orders yet.
                    </p>
                    <button
                      type="button"
                      onClick={onGoToNewOrder}
                      className="mt-3 px-4 py-2 bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg hover:bg-amber-300"
                    >
                      Place first order
                    </button>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-[var(--app-text-muted)]">
                    No orders match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => (
                  <tr key={order.id} className="rm-row transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[var(--app-text)]">
                        {order.id}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                        {formatDateTime(order.createdAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 min-w-[260px] max-w-[380px]">
                      <div className="font-medium text-[var(--app-text)] truncate">
                        {order.serviceName}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--app-text-muted)] truncate font-mono">
                        {order.link}
                      </div>
                      {order.dripFeed && (
                        <div className="mt-0.5 text-[11px] text-[var(--app-accent-text)]">
                          Drip-feed · {order.dripRuns} runs every {order.dripIntervalMin}m
                        </div>
                      )}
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
                      <button
                        type="button"
                        onClick={() => onReorder(order.serviceId)}
                        className="px-3 py-1.5 text-xs font-medium text-[var(--app-text)] bg-[var(--app-surface-alt)] border border-[var(--app-border)] hover:bg-white/15 rounded-md transition-colors"
                      >
                        Reorder
                      </button>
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
