import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  IndianRupee,
  Layers,
  QrCode,
  Search,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  AppView,
  OrderStatus,
  SmmOrder,
  SmmService,
  UserAccount,
} from '../../types/smm';
import {
  calcMarginPercent,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatRate,
} from '../../lib/storage';
import { StatusText } from '../StatusText';

interface DashboardViewProps {
  user: UserAccount;
  services: SmmService[];
  orders: SmmOrder[];
  pendingDepositsCount: number;
  onNavigate: (view: AppView) => void;
  onOrderService: (serviceId: string) => void;
}

type RangeKey = '7d' | '14d' | '30d';

interface ChartPoint {
  label: string;
  isoDay: string;
  value: number;
  count: number;
}

const RANGE_DAYS: Record<RangeKey, number> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
};

export function DashboardView({
  user,
  services,
  orders,
  pendingDepositsCount,
  onNavigate,
  onOrderService,
}: DashboardViewProps) {
  const isAdmin = user.role === 'admin';
  const [range, setRange] = useState<RangeKey>('7d');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const scopedOrders = useMemo(
    () => (isAdmin ? orders : orders.filter((o) => o.userId === user.id)),
    [isAdmin, orders, user.id],
  );

  const nonCanceledOrders = useMemo(
    () => scopedOrders.filter((o) => o.status !== 'Canceled'),
    [scopedOrders],
  );

  const totalVolume = useMemo(
    () => nonCanceledOrders.reduce((sum, o) => sum + o.charge, 0),
    [nonCanceledOrders],
  );

  const activeServices = useMemo(
    () => services.filter((s) => s.active),
    [services],
  );

  const activeOrdersCount = useMemo(
    () =>
      scopedOrders.filter(
        (o) =>
          o.status === 'Pending' ||
          o.status === 'Processing' ||
          o.status === 'In Progress',
      ).length,
    [scopedOrders],
  );

  const avgMargin = useMemo(() => {
    if (services.length === 0) return 0;
    const sum = services.reduce(
      (acc, s) => acc + calcMarginPercent(s.rate, s.baseCost),
      0,
    );
    return sum / services.length;
  }, [services]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedOrders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.serviceName.toLowerCase().includes(q) ||
        order.platform.toLowerCase().includes(q) ||
        order.userEmail.toLowerCase().includes(q)
      );
    });
  }, [scopedOrders, search, statusFilter]);

  const chartData: ChartPoint[] = useMemo(() => {
    const days = RANGE_DAYS[range];
    const buckets = new Map<string, { value: number; count: number; label: string }>();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(today.getTime() - i * 86_400_000);
      const isoDay = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
      });
      buckets.set(isoDay, { value: 0, count: 0, label });
    }

    nonCanceledOrders.forEach((order) => {
      const d = new Date(order.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const isoDay = d.toISOString().slice(0, 10);
      const bucket = buckets.get(isoDay);
      if (bucket) {
        bucket.value += order.charge;
        bucket.count += 1;
      }
    });

    return Array.from(buckets.entries()).map(([isoDay, entry]) => ({
      isoDay,
      label: entry.label,
      value: Math.round(entry.value * 100) / 100,
      count: entry.count,
    }));
  }, [nonCanceledOrders, range]);

  const chartGeometry = useMemo(() => {
    const width = 520;
    const height = 220;
    const padLeft = 56;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxRaw = Math.max(...chartData.map((p) => p.value), 500);
    const maxVal = Math.ceil(maxRaw / 500) * 500;

    const points = chartData.map((point, idx) => {
      const x =
        chartData.length <= 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (chartData.length - 1)) * plotW;
      const y = padTop + plotH - (point.value / maxVal) * plotH;
      return { x, y, ...point };
    });

    const buildSmoothPath = (pts: typeof points): string => {
      if (pts.length === 0) return '';
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const cx = ((p0.x + p1.x) / 2).toFixed(1);
        d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
      return d;
    };

    const linePath = buildSmoothPath(points);
    const baselineY = padTop + plotH;
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padTop + plotH - t * plotH,
      label: `₹${Math.round(t * maxVal).toLocaleString('en-IN')}`,
    }));

    const xLabelStep = chartData.length > 14 ? 5 : chartData.length > 7 ? 3 : 1;

    return {
      width,
      height,
      padLeft,
      padTop,
      plotW,
      plotH,
      baselineY,
      maxVal,
      points,
      linePath,
      areaPath,
      yTicks,
      xLabelStep,
    };
  }, [chartData]);

  const activeHover =
    hoveredIdx !== null ? chartGeometry.points[hoveredIdx] ?? null : null;
  const chartTotal = useMemo(
    () => chartData.reduce((sum, p) => sum + p.value, 0),
    [chartData],
  );

  const featuredServices = activeServices.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* #1 Provider Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[image:var(--app-hero)] border border-white/15 p-5 sm:p-6 shadow-xl shadow-indigo-950/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-highlight)]">
            <Award className="h-4 w-4" />
            <span>India&apos;s #1 SMM Provider · Direct Wholesale ₹ Rates</span>
          </div>
          <h2 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-white">
            Welcome back, {user.name}
          </h2>
          <p className="mt-1 text-sm text-emerald-50">
            {isAdmin
              ? `Adjust ₹ rates per 1,000, manage your UPI QR code, and review ${pendingDepositsCount} pending payment request${pendingDepositsCount === 1 ? '' : 's'}.`
              : 'All orders are priced in Indian Rupees (₹) with instant UPI QR deposits.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('admin_upi')}
                className="h-10 px-4 inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                <QrCode className="h-4 w-4" />
                <span>UPI &amp; QR Settings</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin_rates')}
                className="h-10 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                Adjust ₹ Rates
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('add_funds')}
                className="h-10 px-4 inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                <QrCode className="h-4 w-4" />
                <span>Add UPI Funds</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('new_order')}
                className="h-10 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                New Order
              </button>
            </>
          )}
        </div>
      </section>

      {/* 4 Vibrant Jewel-Tone Gradient KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[image:var(--app-kpi-1)] text-white rounded-xl p-5 flex items-start justify-between gap-4 shadow-lg shadow-blue-950/30">
          <div>
            <div className="text-xs font-medium text-emerald-50">
              {isAdmin ? 'Total orders' : 'Orders placed'}
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {formatNumber(scopedOrders.length)}
            </div>
            <div className="mt-1 text-xs text-emerald-50">
              {activeOrdersCount} active in queue
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
            <ShoppingBag className="h-5 w-5 text-white" />
          </div>
        </div>

        <div className="bg-[image:var(--app-kpi-2)] text-white rounded-xl p-5 flex items-start justify-between gap-4 shadow-lg shadow-emerald-950/30">
          <div>
            <div className="text-xs font-medium text-emerald-100">
              {isAdmin ? 'Active services' : 'Active orders'}
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {isAdmin
                ? `${activeServices.length}/${services.length}`
                : formatNumber(activeOrdersCount)}
            </div>
            <div className="mt-1 text-xs text-emerald-100">
              {isAdmin ? 'Live ₹ catalog rates' : 'Processing & pending'}
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
            <Layers className="h-5 w-5 text-white" />
          </div>
        </div>

        <div className="bg-[image:var(--app-kpi-3)] text-white rounded-xl p-5 flex items-start justify-between gap-4 shadow-lg shadow-violet-950/30">
          <div>
            <div className="text-xs font-medium text-violet-100">
              {isAdmin ? 'Average margin' : 'INR wallet balance'}
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {isAdmin
                ? `${avgMargin.toFixed(1)}%`
                : formatCurrency(user.balance)}
            </div>
            <div className="mt-1 text-xs text-violet-100">
              {isAdmin ? 'Across all services' : 'UPI deposits enabled'}
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
            {isAdmin ? (
              <TrendingUp className="h-5 w-5 text-white" />
            ) : (
              <Wallet className="h-5 w-5 text-white" />
            )}
          </div>
        </div>

        <div className="bg-[image:var(--app-kpi-4)] text-white rounded-xl p-5 flex items-start justify-between gap-4 shadow-lg shadow-orange-950/30">
          <div>
            <div className="text-xs font-medium text-amber-100">
              {isAdmin ? 'Gross revenue' : 'Total spent'}
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {formatCurrency(isAdmin ? totalVolume : user.totalSpent)}
            </div>
            <div className="mt-1 text-xs text-amber-100">
              {nonCanceledOrders.length} fulfilled or active
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
            <IndianRupee className="h-5 w-5 text-white" />
          </div>
        </div>
      </div>

      {/* Main 2-column row: Order Table (left) + Smooth Colorful Revenue Area Chart (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-6 items-stretch">
        <section className="rm-surface rounded-xl flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--app-border-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[var(--app-text)]">Order Table</h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none sm:w-44">
                <Search className="h-3.5 w-3.5 text-[var(--app-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search order…"
                  aria-label="Search dashboard orders"
                  className="w-full h-9 pl-8 pr-2.5 rm-input rounded-lg text-xs text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as OrderStatus | 'All')
                }
                aria-label="Filter order status"
                className="h-9 px-2.5 rm-input rounded-lg text-xs text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
              >
                <option value="All">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="Processing">Processing</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Canceled">Canceled</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                  <th className="py-3 px-4 whitespace-nowrap">Order</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Qty</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 px-4 text-center text-sm text-[var(--app-text-muted)]"
                    >
                      No orders match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.slice(0, 7).map((order) => (
                    <tr
                      key={order.id}
                      className="rm-row transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-[var(--app-text)]">
                          {order.id}
                        </div>
                        <div className="text-[11px] text-[var(--app-text-muted)] tabular-nums mt-0.5">
                          {formatDateTime(order.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-4 min-w-[180px] max-w-[260px]">
                        <div className="font-medium text-[var(--app-text)] truncate">
                          {order.serviceName}
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)] mt-0.5 truncate">
                          {order.platform}
                          {isAdmin ? ` · ${order.userEmail}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[var(--app-text)] whitespace-nowrap">
                        {formatNumber(order.quantity)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[var(--app-highlight)] whitespace-nowrap">
                        {formatCurrency(order.charge)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusText status={order.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-[var(--app-border-soft)] rm-surface-alt flex items-center justify-between gap-4 text-xs text-[var(--app-text-muted)]">
            <span className="tabular-nums">
              Showing {Math.min(7, filteredOrders.length)} of{' '}
              {filteredOrders.length} orders
            </span>
            <button
              type="button"
              onClick={() => onNavigate(isAdmin ? 'admin_orders' : 'orders')}
              className="inline-flex items-center gap-1 font-medium text-[var(--app-accent-text)] hover:underline whitespace-nowrap"
            >
              {isAdmin ? 'Open Order Queue' : 'View all orders'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Smooth Vibrant Revenue / Spend Area Chart */}
        <section className="rm-surface rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--app-text)]">
                {isAdmin ? 'Revenue (₹)' : 'Order Spend (₹)'}
              </h2>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold tabular-nums text-[var(--app-text)]">
                  {formatCurrency(chartTotal)}
                </span>
                <span className="text-xs text-[var(--app-text-muted)]">
                  last {RANGE_DAYS[range]} days
                </span>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Chart date range"
              className="flex items-center gap-0.5 p-0.5 bg-slate-900 border border-white/10 rounded-lg shrink-0"
            >
              {(['7d', '14d', '30d'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={range === key}
                  onClick={() => setRange(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    range === key
                      ? 'bg-[image:var(--app-tab-active)] text-[var(--app-tab-active-text)] font-semibold'
                      : 'text-[var(--app-text-muted)] hover:text-[var(--app-text)]'
                  }`}
                >
                  {key.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex-1 min-h-[220px] flex items-center">
            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              className="w-full h-full max-h-[260px] overflow-visible"
              role="img"
              aria-label={`${isAdmin ? 'Revenue' : 'Order spend'} over the last ${RANGE_DAYS[range]} days`}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient
                  id="reachmintAreaGradDark"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                  <stop offset="55%" stopColor="#6366f1" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient
                  id="reachmintLineGrad"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="0"
                >
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="55%" stopColor="#60a5fa" />
                  <stop offset="100%" stopColor="#c084fc" />
                </linearGradient>
              </defs>

              {chartGeometry.yTicks.map((tick) => (
                <g key={tick.label}>
                  <line
                    x1={chartGeometry.padLeft}
                    x2={chartGeometry.width - 16}
                    y1={tick.y}
                    y2={tick.y}
                    stroke="#334155"
                    strokeOpacity="0.6"
                    strokeWidth="1"
                    strokeDasharray={tick.label === '₹0' ? undefined : '3 3'}
                  />
                  <text
                    x={chartGeometry.padLeft - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#94a3b8"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {chartGeometry.areaPath && (
                <path d={chartGeometry.areaPath} fill="url(#reachmintAreaGradDark)" />
              )}
              {chartGeometry.linePath && (
                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke="url(#reachmintLineGrad)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {activeHover && (
                <line
                  x1={activeHover.x}
                  x2={activeHover.x}
                  y1={chartGeometry.padTop}
                  y2={chartGeometry.baselineY}
                  stroke="#38bdf8"
                  strokeWidth="1"
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
              )}

              {chartGeometry.points.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                const showXLabel =
                  idx % chartGeometry.xLabelStep === 0 ||
                  idx === chartGeometry.points.length - 1;
                return (
                  <g key={pt.isoDay}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 5.5 : pt.value > 0 ? 3.5 : 0}
                      fill="#22d3ee"
                      stroke="#0f172a"
                      strokeWidth="2"
                    />
                    {showXLabel && (
                      <text
                        x={pt.x}
                        y={chartGeometry.height - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#94a3b8"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.label}
                      </text>
                    )}
                    <rect
                      x={pt.x - chartGeometry.plotW / Math.max(chartData.length, 2) / 2}
                      y={chartGeometry.padTop}
                      width={chartGeometry.plotW / Math.max(chartData.length, 2)}
                      height={chartGeometry.plotH}
                      fill="transparent"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onFocus={() => setHoveredIdx(idx)}
                    />
                  </g>
                );
              })}
            </svg>

            {activeHover && (
              <div className="pointer-events-none absolute top-1 left-14 bg-slate-950 border border-cyan-400/40 text-[var(--app-text)] text-xs rounded-lg px-3 py-2 shadow-xl">
                <div className="font-medium text-[var(--app-accent-text)]">{activeHover.label}</div>
                <div className="font-mono font-semibold tabular-nums mt-0.5">
                  {formatCurrency(activeHover.value)} · {activeHover.count} order
                  {activeHover.count === 1 ? '' : 's'}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--app-border-soft)] flex items-center justify-between text-xs text-[var(--app-text-muted)]">
            <span>Synced from order ledger (INR)</span>
            <button
              type="button"
              onClick={() => onNavigate(isAdmin ? 'admin_rates' : 'new_order')}
              className="font-medium text-[var(--app-highlight)] hover:underline whitespace-nowrap"
            >
              {isAdmin ? 'Adjust rates' : 'Place new order'}
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Live ₹ Service Rates Row */}
      <section className="rm-surface rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--app-border-soft)] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--app-text)]">
              Top #1 provider rates (₹ / 1K)
            </h2>
            <p className="text-xs text-[var(--app-text-muted)] mt-0.5">
              {isAdmin
                ? 'Rates shown here update immediately whenever edited in Rate Manager.'
                : 'Live Indian Rupee pricing per 1,000 quantity.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isAdmin ? 'admin_rates' : 'services')}
            className="text-xs font-medium text-[var(--app-accent-text)] hover:underline whitespace-nowrap shrink-0"
          >
            {isAdmin ? 'Manage all rates' : 'Browse full catalog'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/10">
          {featuredServices.map((service) => (
            <div
              key={service.id}
              className="bg-[var(--app-surface)] rm-row transition-colors p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="text-xs text-[var(--app-text-muted)]">
                  #{service.code} · {service.platform}
                </div>
                <div className="mt-1 text-sm font-medium text-[var(--app-text)] leading-snug">
                  {service.name}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--app-border-soft)]">
                <div className="font-mono text-sm font-bold tabular-nums text-[var(--app-accent-text)]">
                  {formatRate(service.rate)}{' '}
                  <span className="text-[11px] font-normal text-[var(--app-text-muted)]">
                    / 1K
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    isAdmin
                      ? onNavigate('admin_rates')
                      : onOrderService(service.id)
                  }
                  className="text-xs font-semibold text-[var(--app-highlight)] hover:text-amber-200 transition-colors whitespace-nowrap"
                >
                  {isAdmin ? 'Edit' : 'Order'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
