import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  IndianRupee,
  LifeBuoy,
  MessageCircle,
  QrCode,
  RefreshCcw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PLATFORMS } from '../../data/seed';
import type { Platform, SmmOrder, SmmService, UserAccount } from '../../types/smm';
import {
  calcCharge,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatRate,
} from '../../lib/storage';
import { StatusText } from '../StatusText';

interface NewOrderViewProps {
  user: UserAccount;
  services: SmmService[];
  orders: SmmOrder[];
  preselectedServiceId: string | null;
  onClearPreselect: () => void;
  onPlaceOrder: (payload: {
    serviceId: string;
    link: string;
    quantity: number;
    dripFeed: boolean;
    dripRuns: number;
    dripIntervalMin: number;
  }) => string | null;
  onGoToAddFunds: () => void;
  onGoToOrders: () => void;
  onGoToServices?: () => void;
  onGoToTickets?: () => void;
}

const QTY_PRESETS = [100, 500, 1000, 2500, 5000, 10000];

export function NewOrderView({
  user,
  services,
  orders,
  preselectedServiceId,
  onClearPreselect,
  onPlaceOrder,
  onGoToAddFunds,
  onGoToOrders,
  onGoToServices,
  onGoToTickets,
}: NewOrderViewProps) {
  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);

  const [platformFilter, setPlatformFilter] = useState<Platform | 'All'>('All');
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    activeServices[0]?.id ?? '',
  );
  const [link, setLink] = useState('');
  const [quantityRaw, setQuantityRaw] = useState('1000');
  const [dripFeed, setDripFeed] = useState(false);
  const [dripRunsRaw, setDripRunsRaw] = useState('3');
  const [dripIntervalRaw, setDripIntervalRaw] = useState('60');
  const [error, setError] = useState<string | null>(null);
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!preselectedServiceId) return;
    const target = activeServices.find((s) => s.id === preselectedServiceId);
    if (target) {
      setPlatformFilter(target.platform);
      setSelectedServiceId(target.id);
      setQuantityRaw(String(Math.max(target.minQty, Math.min(1000, target.maxQty))));
      setError(null);
    }
    onClearPreselect();
  }, [preselectedServiceId, activeServices, onClearPreselect]);

  const filteredServices = useMemo(() => {
    if (platformFilter === 'All') return activeServices;
    return activeServices.filter((s) => s.platform === platformFilter);
  }, [activeServices, platformFilter]);

  const selectedService = useMemo(() => {
    return (
      filteredServices.find((s) => s.id === selectedServiceId) ??
      filteredServices[0] ??
      null
    );
  }, [filteredServices, selectedServiceId]);

  useEffect(() => {
    if (selectedService && selectedService.id !== selectedServiceId) {
      setSelectedServiceId(selectedService.id);
    }
  }, [selectedService, selectedServiceId]);

  const userOrders = useMemo(
    () => orders.filter((o) => o.userId === user.id),
    [orders, user.id],
  );
  const activeCount = userOrders.filter(
    (o) =>
      o.status === 'Pending' ||
      o.status === 'Processing' ||
      o.status === 'In Progress',
  ).length;
  const popularServices = useMemo(() => activeServices.slice(0, 6), [activeServices]);
  const recentOrders = useMemo(() => userOrders.slice(0, 5), [userOrders]);
  const accountTier =
    user.totalSpent >= 5000 ? 'VIP' : user.totalSpent >= 500 ? 'ACTIVE' : 'NEW';
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const qtyPerRun = Math.max(0, Math.floor(Number(quantityRaw) || 0));
  const runs = dripFeed ? Math.max(2, Math.floor(Number(dripRunsRaw) || 2)) : 1;
  const intervalMin = dripFeed ? Math.max(10, Math.floor(Number(dripIntervalRaw) || 60)) : 0;
  const totalQuantity = qtyPerRun * runs;
  const totalCharge = selectedService ? calcCharge(totalQuantity, selectedService.rate) : 0;
  const insufficientBalance = totalCharge > user.balance;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLastOrderId(null);

    if (!selectedService) {
      setError('No active service is currently available.');
      return;
    }
    const cleanLink = link.trim();
    if (!cleanLink || cleanLink.length < 5) {
      setError('Enter a valid target profile, post, or video URL.');
      return;
    }
    if (qtyPerRun < selectedService.minQty || qtyPerRun > selectedService.maxQty) {
      setError(
        `Quantity must be between ${formatNumber(selectedService.minQty)} and ${formatNumber(selectedService.maxQty)}.`,
      );
      return;
    }
    if (insufficientBalance) {
      setError('Insufficient INR balance. Add funds via UPI before placing this order.');
      return;
    }

    const orderId = onPlaceOrder({
      serviceId: selectedService.id,
      link: cleanLink,
      quantity: totalQuantity,
      dripFeed,
      dripRuns: runs,
      dripIntervalMin: intervalMin,
    });

    if (orderId) {
      setLastOrderId(orderId);
      setLink('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top User Name Hero Card (Matching Screenshot Layout) */}
      <section
        className="rounded-2xl p-5 sm:p-6 text-white shadow-xl"
        style={{ background: 'var(--app-hero)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center text-base sm:text-lg font-bold text-white shrink-0">
              {initials || 'RM'}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider uppercase text-amber-200">
                Welcome Back
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                {user.name}
              </h2>
              <p className="text-xs text-white/85 truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-black/25 border border-white/20">
              <div className="text-[10px] uppercase tracking-wider text-white/75">
                Account Status
              </div>
              <div className="font-mono text-sm font-bold text-amber-300">
                {accountTier}
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToAddFunds}
              className="h-10 px-4 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors whitespace-nowrap"
            >
              Add Funds (UPI)
            </button>
          </div>
        </div>
      </section>

      {/* Vibrant WhatsApp Banner (Clean Mobile Fit) */}
      <a
        href="https://wa.me/919876872799?text=Hi%2C%20I%20need%20help%20with%20my%20ReachMint%20account."
        target="_blank"
        rel="noopener noreferrer"
        data-whatsapp-btn="true"
        className="w-full rounded-xl px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#dc2626] via-[#9333ea] to-[#2563eb] hover:opacity-95 text-white shadow-lg flex items-center justify-center gap-2.5 text-center transition-opacity"
      >
        <MessageCircle className="h-5 w-5 shrink-0 text-white" />
        <span className="text-xs sm:text-sm font-bold uppercase tracking-wide">
          Click to Connect on WhatsApp · +91 98768 72799
        </span>
      </a>

      {/* 4 Icon-Left Account Summary Cards (Spending, Balance, Orders, Status) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={onGoToOrders}
          className="rm-surface rounded-2xl p-5 text-left flex items-center gap-4 shadow-md rm-row transition-all"
        >
          <div className="h-14 w-14 rounded-full bg-[#22c55e] text-white flex items-center justify-center shrink-0 shadow-md">
            <ShoppingCart className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-wide rm-muted">
              Total Orders
            </div>
            <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums leading-tight">
              {formatNumber(userOrders.length)}
            </div>
            <div
              className="mt-1 text-xs font-medium truncate"
              style={{ color: 'var(--app-accent-text)' }}
            >
              {activeCount} active · View orders
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onGoToAddFunds}
          className="rm-surface rounded-2xl p-5 text-left flex items-center gap-4 shadow-md rm-row transition-all"
        >
          <div className="h-14 w-14 rounded-full bg-[#22c55e] text-white flex items-center justify-center shrink-0 shadow-md">
            <IndianRupee className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-wide rm-muted">
              Available Balance
            </div>
            <div
              className="mt-0.5 font-mono text-2xl font-bold tabular-nums leading-tight truncate"
              style={{ color: 'var(--app-highlight)' }}
            >
              {formatCurrency(user.balance)}
            </div>
            <div
              className="mt-1 text-xs font-medium truncate underline underline-offset-2"
              style={{ color: 'var(--app-accent-text)' }}
            >
              Add more funds — Click here
            </div>
          </div>
        </button>

        <div className="rm-surface rounded-2xl p-5 flex items-center gap-4 shadow-md">
          <div className="h-14 w-14 rounded-full bg-[#22c55e] text-white flex items-center justify-center shrink-0 shadow-md">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-wide rm-muted">
              Total Spending
            </div>
            <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums leading-tight truncate">
              {formatCurrency(user.totalSpent)}
            </div>
            <div className="mt-1 text-xs rm-muted truncate">
              Lifetime spend in INR (₹)
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToTickets ?? onGoToOrders}
          className="rm-surface rounded-2xl p-5 text-left flex items-center gap-4 shadow-md rm-row transition-all"
        >
          <div className="h-14 w-14 rounded-full bg-[#22c55e] text-white flex items-center justify-center shrink-0 shadow-md">
            <Award className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-wide rm-muted">
              View Account Status
            </div>
            <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums leading-tight">
              {accountTier}
            </div>
            <div
              className="mt-1 text-xs font-medium truncate"
              style={{ color: 'var(--app-accent-text)' }}
            >
              Open Support Tickets
            </div>
          </div>
        </button>
      </div>

      {/* Main 2-column order layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="rm-surface rounded-xl p-5 sm:p-6 space-y-6"
          noValidate
        >
          <div>
            <h2 className="text-base font-semibold text-[var(--app-text)]">Create order</h2>
            <p className="mt-1 text-sm text-[var(--app-text-muted)]">
              All rates are billed in Indian Rupees (₹) and synced live with the catalog.
            </p>
          </div>

          <div>
            <div className="text-xs font-medium text-[var(--app-text-muted)] mb-2">Platform</div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...PLATFORMS] as const).map((plat) => {
                const isActive = platformFilter === plat;
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setPlatformFilter(plat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[image:var(--app-tab-active)] border-transparent text-[var(--app-tab-active-text)] font-semibold'
                        : 'bg-[var(--app-surface-alt)] border-[var(--app-border)] text-[var(--app-text-muted)] hover:border-white/30'
                    }`}
                  >
                    {plat}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="order-service"
              className="block text-sm font-medium text-[var(--app-text)] mb-1.5"
            >
              Service
            </label>
            {filteredServices.length === 0 ? (
              <div className="p-4 rm-surface-alt border rm-divider rounded-lg text-sm text-[var(--app-text-muted)]">
                No active services match this platform right now.
              </div>
            ) : (
              <select
                id="order-service"
                value={selectedService?.id ?? ''}
                onChange={(e) => {
                  const next = filteredServices.find((s) => s.id === e.target.value);
                  setSelectedServiceId(e.target.value);
                  if (next) {
                    const current = Number(quantityRaw) || 0;
                    if (current < next.minQty || current > next.maxQty) {
                      setQuantityRaw(String(Math.max(next.minQty, Math.min(1000, next.maxQty))));
                    }
                  }
                  setError(null);
                }}
                className="w-full h-11 px-3.5 rm-input rounded-lg text-sm text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
              >
                {filteredServices.map((service) => (
                  <option key={service.id} value={service.id}>
                    #{service.code} · {service.name} — {formatRate(service.rate)} / 1K
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="order-link"
              className="block text-sm font-medium text-[var(--app-text)] mb-1.5"
            >
              Target link
            </label>
            <input
              id="order-link"
              type="url"
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                setError(null);
              }}
              placeholder="https://instagram.com/yourhandle or post URL"
              className="w-full h-11 px-3.5 rm-input rounded-lg text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="order-qty"
                className="text-sm font-medium text-[var(--app-text)]"
              >
                {dripFeed ? 'Quantity per run' : 'Quantity'}
              </label>
              {selectedService && (
                <span className="text-xs font-mono tabular-nums text-[var(--app-text-muted)]">
                  Min {formatNumber(selectedService.minQty)} · Max{' '}
                  {formatNumber(selectedService.maxQty)}
                </span>
              )}
            </div>
            <input
              id="order-qty"
              type="number"
              min={selectedService?.minQty ?? 1}
              max={selectedService?.maxQty ?? 1000000}
              value={quantityRaw}
              onChange={(e) => {
                setQuantityRaw(e.target.value);
                setError(null);
              }}
              className="w-full h-11 px-3.5 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QTY_PRESETS.filter(
                (q) =>
                  !selectedService ||
                  (q >= selectedService.minQty && q <= selectedService.maxQty),
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setQuantityRaw(String(preset));
                    setError(null);
                  }}
                  className="px-2.5 py-1 text-xs font-mono tabular-nums rm-surface-alt hover:opacity-90 border rm-divider text-[var(--app-text)] rounded-md transition-colors"
                >
                  {formatNumber(preset)}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--app-border-soft)]">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[var(--app-text)]">
                  Drip-feed delivery
                </div>
                <div className="text-xs text-[var(--app-text-muted)]">
                  Split the order across repeated runs at a fixed interval.
                </div>
              </div>
              <input
                type="checkbox"
                checked={dripFeed}
                onChange={(e) => setDripFeed(e.target.checked)}
                className="h-4 w-4 accent-emerald-400 rounded"
              />
            </label>

            {dripFeed && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="drip-runs"
                    className="block text-xs font-medium text-[var(--app-text-muted)] mb-1"
                  >
                    Runs
                  </label>
                  <input
                    id="drip-runs"
                    type="number"
                    min={2}
                    max={50}
                    value={dripRunsRaw}
                    onChange={(e) => setDripRunsRaw(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="drip-interval"
                    className="block text-xs font-medium text-[var(--app-text-muted)] mb-1"
                  >
                    Interval (minutes)
                  </label>
                  <input
                    id="drip-interval"
                    type="number"
                    min={10}
                    max={1440}
                    value={dripIntervalRaw}
                    onChange={(e) => setDripIntervalRaw(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-text)]"
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="text-sm text-rose-400 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <span>{error}</span>
              {insufficientBalance && (
                <button
                  type="button"
                  onClick={onGoToAddFunds}
                  className="text-xs font-semibold underline text-[var(--app-highlight)] whitespace-nowrap shrink-0"
                >
                  UPI Deposit
                </button>
              )}
            </div>
          )}

          {lastOrderId && (
            <div className="text-sm text-emerald-400 bg-emerald-500/15 border border-emerald-400/30 rounded-lg px-3.5 py-3 flex items-center justify-between gap-3">
              <span>
                Order <span className="font-mono font-semibold">{lastOrderId}</span> submitted to queue.
              </span>
              <button
                type="button"
                onClick={onGoToOrders}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline whitespace-nowrap shrink-0"
              >
                View orders
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--app-border-soft)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="text-xs text-[var(--app-text-muted)]">
                Total charge ({formatNumber(totalQuantity)} units)
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[var(--app-highlight)]">
                {formatCurrency(totalCharge)}
              </div>
            </div>

            <button
              type="submit"
              disabled={!selectedService}
              className="h-11 px-6 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 text-slate-950 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Place order
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rm-surface rounded-xl p-5 sm:p-6 space-y-5">
            {selectedService ? (
              <>
                <div>
                  <div className="text-xs text-[var(--app-accent-text)]">
                    Service #{selectedService.code} · {selectedService.platform} ·{' '}
                    {selectedService.category}
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-[var(--app-text)] leading-snug">
                    {selectedService.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--app-text-muted)]">
                    {selectedService.description}
                  </p>
                </div>

                <dl className="divide-y divide-[var(--app-border-soft)] border-t border-[var(--app-border-soft)] text-sm">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-[var(--app-text-muted)]">Rate per 1,000</dt>
                    <dd className="font-mono font-bold tabular-nums text-[var(--app-accent-text)]">
                      {formatRate(selectedService.rate)}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-[var(--app-text-muted)]">Min / Max</dt>
                    <dd className="font-mono tabular-nums text-[var(--app-text)]">
                      {formatNumber(selectedService.minQty)} –{' '}
                      {formatNumber(selectedService.maxQty)}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-[var(--app-text-muted)]">Average time</dt>
                    <dd className="text-[var(--app-text)]">{selectedService.avgTime}</dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-[var(--app-text-muted)]">Guarantee</dt>
                    <dd className="text-[var(--app-text)]">{selectedService.refill}</dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-[var(--app-text-muted)]">Balance after order</dt>
                    <dd
                      className={`font-mono font-semibold tabular-nums ${
                        insufficientBalance ? 'text-rose-400' : 'text-[var(--app-highlight)]'
                      }`}
                    >
                      {formatCurrency(user.balance - totalCharge)}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="text-sm text-[var(--app-text-muted)]">
                Select a service to view specifications and live ₹ rate details.
              </p>
            )}
          </div>

          {/* Helpful Order Guidelines Card */}
          <div className="rm-surface rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent-text)' }} />
              <span>Important Order Tips</span>
            </div>
            <ul className="space-y-2 text-xs rm-muted leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" style={{ color: 'var(--app-accent-text)' }} />
                <span>Keep your target account or post set to Public until delivery completes.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" style={{ color: 'var(--app-accent-text)' }} />
                <span>Avoid placing two identical orders on the same link at the same time.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" style={{ color: 'var(--app-accent-text)' }} />
                <span>If an order is canceled, your exact ₹ charge is refunded automatically.</span>
              </li>
            </ul>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onGoToAddFunds}
                className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg"
                style={{
                  background: 'var(--app-cta-bg)',
                  color: 'var(--app-cta-text)',
                }}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Add Funds</span>
              </button>
              {onGoToTickets && (
                <button
                  type="button"
                  onClick={onGoToTickets}
                  className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border rm-divider rm-muted hover:opacity-100"
                >
                  <LifeBuoy className="h-3.5 w-3.5" />
                  <span>Need help?</span>
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Popular Services Strip */}
      <section className="rm-surface rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--app-highlight)' }} />
            <div>
              <h2 className="text-base font-semibold">Popular Services (Tap to Select)</h2>
              <p className="text-xs rm-muted">Quick-load a top package straight into the order form above.</p>
            </div>
          </div>
          {onGoToServices && (
            <button
              type="button"
              onClick={onGoToServices}
              className="text-xs font-semibold inline-flex items-center gap-1 hover:underline"
              style={{ color: 'var(--app-accent-text)' }}
            >
              <span>View all services</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {popularServices.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => {
                setPlatformFilter(srv.platform);
                setSelectedServiceId(srv.id);
                setQuantityRaw(String(Math.max(srv.minQty, Math.min(1000, srv.maxQty))));
                setError(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-left p-4 rounded-xl border rm-divider rm-surface-alt rm-row transition-colors flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] rm-muted">
                  <span>{srv.platform}</span>
                  <span className="font-mono tabular-nums">#{srv.code}</span>
                </div>
                <div className="mt-1 text-sm font-semibold leading-snug">{srv.name}</div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t rm-divider text-xs">
                <span className="rm-muted">{srv.refill}</span>
                <span
                  className="font-mono font-bold tabular-nums"
                  style={{ color: 'var(--app-highlight)' }}
                >
                  {formatRate(srv.rate)} / 1K
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom 2-column Activity & Status Legend */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.65fr] gap-6">
        <section className="rm-surface rounded-xl overflow-hidden">
          <div className="p-5 border-b rm-divider flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Recent Orders</h2>
              <p className="text-xs rm-muted">Your latest placed orders and current status.</p>
            </div>
            <button
              type="button"
              onClick={onGoToOrders}
              className="text-xs font-semibold inline-flex items-center gap-1 hover:underline"
              style={{ color: 'var(--app-accent-text)' }}
            >
              <span>All orders</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium">No orders placed yet</p>
              <p className="text-xs rm-muted max-w-sm mx-auto">
                Your wallet starts at ₹0.00. Add funds via UPI QR first, then place your first order above to track progress here.
              </p>
              <button
                type="button"
                onClick={onGoToAddFunds}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg"
                style={{
                  background: 'var(--app-cta-bg)',
                  color: 'var(--app-cta-text)',
                }}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Go to UPI Deposit</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b rm-divider rm-surface-alt text-[11px] rm-muted">
                    <th className="py-2.5 px-4">Order</th>
                    <th className="py-2.5 px-4">Service</th>
                    <th className="py-2.5 px-4 text-right">Charge</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border-soft)]">
                  {recentOrders.map((ord) => (
                    <tr key={ord.id} className="rm-row">
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        <div>{ord.id}</div>
                        <div className="text-[11px] rm-muted">{formatDateTime(ord.createdAt)}</div>
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="font-medium truncate max-w-[240px]">{ord.serviceName}</div>
                        <div className="text-[11px] rm-muted font-mono tabular-nums">
                          {formatNumber(ord.quantity)} units
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(ord.charge)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <StatusText status={ord.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rm-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <RefreshCcw className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent-text)' }} />
            <h2 className="text-base font-semibold">Order Status Guide</h2>
          </div>
          <dl className="space-y-3 text-xs">
            <div>
              <dt className="font-semibold text-amber-400">Pending</dt>
              <dd className="rm-muted mt-0.5">Order received and queued for start.</dd>
            </div>
            <div>
              <dt className="font-semibold text-sky-400">Processing / In Progress</dt>
              <dd className="rm-muted mt-0.5">Delivery is actively running on your target link.</dd>
            </div>
            <div>
              <dt className="font-semibold text-emerald-400">Completed</dt>
              <dd className="rm-muted mt-0.5">Requested quantity has been delivered.</dd>
            </div>
            <div>
              <dt className="font-semibold text-rose-400">Canceled</dt>
              <dd className="rm-muted mt-0.5">Full ₹ order amount is automatically refunded to your wallet.</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
