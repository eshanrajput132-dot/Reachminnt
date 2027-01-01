import { useMemo, useState, type FormEvent } from 'react';
import { Minus, Plus, RotateCcw, Search, X } from 'lucide-react';
import { PLATFORMS } from '../../data/seed';
import type {
  Platform,
  RateAuditEntry,
  SmmOrder,
  SmmService,
} from '../../types/smm';
import {
  calcMarginPercent,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatRate,
  roundRate,
} from '../../lib/storage';

interface AdminRatesViewProps {
  services: SmmService[];
  orders: SmmOrder[];
  rateAudit: RateAuditEntry[];
  onUpdateService: (
    serviceId: string,
    updates: Partial<Pick<SmmService, 'rate' | 'baseCost' | 'active' | 'minQty' | 'maxQty'>>,
  ) => void;
  onBulkAdjustRates: (serviceIds: string[], percentDelta: number) => void;
  onAddService: (service: Omit<SmmService, 'id' | 'code' | 'updatedAt'>) => void;
  onRevertRate: (entry: RateAuditEntry) => void;
  onResetDefaultRates: () => void;
}

interface DraftRow {
  rate: string;
  baseCost: string;
}

export function AdminRatesView({
  services,
  orders,
  rateAudit,
  onUpdateService,
  onBulkAdjustRates,
  onAddService,
  onRevertRate,
  onResetDefaultRates,
}: AdminRatesViewProps) {
  const [platformFilter, setPlatformFilter] = useState<Platform | 'All'>('All');
  const [search, setSearch] = useState('');
  const [bulkPercentRaw, setBulkPercentRaw] = useState('10');
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPlatform, setNewPlatform] = useState<Platform>('Instagram');
  const [newCategory, setNewCategory] = useState('Followers');
  const [newDesc, setNewDesc] = useState('');
  const [newCost, setNewCost] = useState('80');
  const [newRate, setNewRate] = useState('140');
  const [newMin, setNewMin] = useState('100');
  const [newMax, setNewMax] = useState('50000');
  const [newAvgTime, setNewAvgTime] = useState('1 hr');
  const [newRefill, setNewRefill] = useState('30-Day Refill');
  const [modalError, setModalError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (platformFilter !== 'All' && s.platform !== platformFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.platform.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        String(s.code).includes(q)
      );
    });
  }, [services, platformFilter, search]);

  const activeCount = useMemo(
    () => services.filter((s) => s.active).length,
    [services],
  );
  const avgMargin = useMemo(() => {
    if (services.length === 0) return 0;
    const sum = services.reduce(
      (acc, s) => acc + calcMarginPercent(s.rate, s.baseCost),
      0,
    );
    return sum / services.length;
  }, [services]);
  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Canceled')
        .reduce((acc, o) => acc + o.charge, 0),
    [orders],
  );

  const formatDraftRate = (value: number) =>
    Math.abs(value - Math.round(value)) > 0.001
      ? value.toFixed(2)
      : value.toFixed(0);

  const getDraft = (s: SmmService): DraftRow =>
    drafts[s.id] ?? {
      rate: formatDraftRate(s.rate),
      baseCost: formatDraftRate(s.baseCost),
    };

  const isRowDirty = (s: SmmService): boolean => {
    const d = drafts[s.id];
    if (!d) return false;
    const parsedRate = Number(d.rate);
    const parsedCost = Number(d.baseCost);
    return (
      Math.abs(parsedRate - s.rate) > 0.001 ||
      Math.abs(parsedCost - s.baseCost) > 0.001
    );
  };

  const dirtyServices = services.filter(isRowDirty);

  const setDraftField = (
    service: SmmService,
    field: keyof DraftRow,
    value: string,
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [service.id]: {
        ...(prev[service.id] ?? {
          rate: formatDraftRate(service.rate),
          baseCost: formatDraftRate(service.baseCost),
        }),
        [field]: value,
      },
    }));
  };

  const nudgeRate = (service: SmmService, delta: number) => {
    const current = Number(getDraft(service).rate);
    const base = Number.isFinite(current) ? current : service.rate;
    const next = roundRate(Math.max(1, base + delta));
    setDraftField(service, 'rate', formatDraftRate(next));
  };

  const commitRow = (service: SmmService) => {
    const d = getDraft(service);
    const nextRate = Number(d.rate);
    const nextCost = Number(d.baseCost);
    if (!Number.isFinite(nextRate) || nextRate <= 0) return;
    if (!Number.isFinite(nextCost) || nextCost < 0) return;
    onUpdateService(service.id, {
      rate: roundRate(nextRate),
      baseCost: roundRate(nextCost),
    });
    setDrafts((prev) => {
      const copy = { ...prev };
      delete copy[service.id];
      return copy;
    });
  };

  const saveAllDirty = () => {
    dirtyServices.forEach((s) => commitRow(s));
  };

  const discardRow = (serviceId: string) => {
    setDrafts((prev) => {
      const copy = { ...prev };
      delete copy[serviceId];
      return copy;
    });
  };

  const handleBulkApply = () => {
    const pct = Number(bulkPercentRaw);
    if (!Number.isFinite(pct) || pct === 0 || pct <= -100 || pct > 500) return;
    const ids = filtered.map((s) => s.id);
    if (ids.length === 0) return;
    onBulkAdjustRates(ids, pct);
    setDrafts((prev) => {
      const copy = { ...prev };
      ids.forEach((id) => delete copy[id]);
      return copy;
    });
  };

  const handleCreateService = (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const rateNum = Number(newRate);
    const costNum = Number(newCost);
    const minNum = Math.floor(Number(newMin));
    const maxNum = Math.floor(Number(newMax));

    if (newName.trim().length < 3) {
      setModalError('Enter a descriptive service name.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      setModalError('Selling rate per 1,000 must be greater than ₹0.');
      return;
    }
    if (!Number.isFinite(costNum) || costNum < 0) {
      setModalError('Base cost must be ₹0 or greater.');
      return;
    }
    if (!Number.isFinite(minNum) || !Number.isFinite(maxNum) || minNum < 1 || maxNum < minNum) {
      setModalError('Max quantity must be greater than or equal to min quantity.');
      return;
    }

    onAddService({
      name: newName.trim(),
      platform: newPlatform,
      category: newCategory.trim() || 'Growth',
      description:
        newDesc.trim() ||
        'Standard campaign delivery configured from the admin rate manager.',
      baseCost: roundRate(costNum),
      rate: roundRate(rateNum),
      minQty: minNum,
      maxQty: maxNum,
      avgTime: newAvgTime.trim() || '1 hr',
      refill: newRefill.trim() || '30-Day Refill',
      active: true,
    });

    setNewName('');
    setNewDesc('');
    setAddModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* 4 Colorful Gradient KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[image:var(--app-kpi-1)] text-white rounded-xl p-4 sm:p-5 shadow-lg shadow-blue-950/30">
          <div className="text-xs font-medium text-emerald-50">Active services</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {activeCount} / {services.length}
          </div>
        </div>
        <div className="bg-[image:var(--app-kpi-2)] text-white rounded-xl p-4 sm:p-5 shadow-lg shadow-emerald-950/30">
          <div className="text-xs font-medium text-emerald-100">Average margin</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {avgMargin.toFixed(1)}%
          </div>
        </div>
        <div className="bg-[image:var(--app-kpi-3)] text-white rounded-xl p-4 sm:p-5 shadow-lg shadow-violet-950/30">
          <div className="text-xs font-medium text-violet-100">Total orders</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {formatNumber(orders.length)}
          </div>
        </div>
        <div className="bg-[image:var(--app-kpi-4)] text-white rounded-xl p-4 sm:p-5 shadow-lg shadow-orange-950/30">
          <div className="text-xs font-medium text-amber-100">Gross revenue (₹)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {formatCurrency(totalRevenue)}
          </div>
        </div>
      </div>

      {/* Controls & Bulk Rate Adjustment bar */}
      <div className="rm-surface rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {(['All', ...PLATFORMS] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  platformFilter === plat
                    ? 'bg-[image:var(--app-tab-active)] border-transparent text-[var(--app-tab-active-text)] font-semibold'
                    : 'bg-[var(--app-surface-alt)] border-[var(--app-border)] text-[var(--app-text-muted)] hover:border-white/30'
                }`}
              >
                {plat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-none sm:w-56">
              <Search className="h-4 w-4 text-[var(--app-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter service…"
                aria-label="Filter services"
                className="w-full h-9 pl-9 pr-3 rm-input rounded-lg text-xs text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={onResetDefaultRates}
              className="h-9 px-3 inline-flex items-center gap-1.5 bg-[var(--app-surface-alt)] border border-[var(--app-border)] hover:bg-white/10 rounded-lg text-xs font-medium text-[var(--app-text)] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset defaults</span>
            </button>

            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add service</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--app-border-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-[var(--app-text)]">
              Bulk adjust rate (%):
            </span>
            <input
              type="number"
              step="1"
              min={-90}
              max={500}
              value={bulkPercentRaw}
              onChange={(e) => setBulkPercentRaw(e.target.value)}
              aria-label="Bulk rate adjustment percentage"
              className="w-24 h-9 px-2.5 rm-input rounded-lg text-xs font-mono tabular-nums text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleBulkApply}
              className="h-9 px-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Apply to {filtered.length} shown
            </button>
            <div className="flex items-center gap-1">
              {[-10, -5, 5, 10, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setBulkPercentRaw(String(pct));
                    onBulkAdjustRates(
                      filtered.map((s) => s.id),
                      pct,
                    );
                    setDrafts((prev) => {
                      const copy = { ...prev };
                      filtered.forEach((s) => delete copy[s.id]);
                      return copy;
                    });
                  }}
                  className="px-2 py-1 text-[11px] font-mono tabular-nums bg-[var(--app-surface-alt)] border border-[var(--app-border)] hover:bg-white/15 text-[var(--app-text)] rounded transition-colors"
                >
                  {pct > 0 ? `+${pct}%` : `${pct}%`}
                </button>
              ))}
            </div>
          </div>

          {dirtyServices.length > 0 && (
            <button
              type="button"
              onClick={saveAllDirty}
              className="h-9 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Save {dirtyServices.length} unsaved change
              {dirtyServices.length > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>

      {/* Inline Editable INR Rate Table */}
      <div className="rm-surface rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                <th className="py-3 px-4 whitespace-nowrap">ID</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Base Cost / 1K</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Your Rate / 1K (₹)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Margin</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-[var(--app-text-muted)]">
                    No services matched your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((service) => {
                  const draft = getDraft(service);
                  const dirty = isRowDirty(service);
                  const numericRate = Number(draft.rate) || 0;
                  const numericCost = Number(draft.baseCost) || 0;
                  const profit = numericRate - numericCost;
                  const marginPct = calcMarginPercent(numericRate, numericCost);

                  return (
                    <tr
                      key={service.id}
                      className={`transition-colors ${
                        dirty ? 'bg-blue-500/10' : 'rm-row'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-[var(--app-accent-text)] whitespace-nowrap">
                        {service.code}
                      </td>

                      <td className="py-3 px-4 min-w-[230px]">
                        <div className="font-medium text-[var(--app-text)]">
                          {service.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                          {service.platform} · {service.category} · Min{' '}
                          {formatNumber(service.minQty)}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span className="text-xs text-[var(--app-text-muted)] font-mono">₹</span>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={draft.baseCost}
                            onChange={(e) =>
                              setDraftField(service, 'baseCost', e.target.value)
                            }
                            aria-label={`Base cost for ${service.name}`}
                            className="w-20 h-9 px-2 text-right rm-input rounded-md font-mono text-xs tabular-nums text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
                          />
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => nudgeRate(service, -5)}
                            aria-label={`Decrease rate for ${service.name}`}
                            className="h-9 w-7 flex items-center justify-center border border-white/15 hover:bg-white/10 rounded-md text-[var(--app-text)] bg-slate-900"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <div className="relative">
                            <span className="text-xs text-[var(--app-highlight)] font-mono absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none">
                              ₹
                            </span>
                            <input
                              type="number"
                              min={1}
                              step="1"
                              value={draft.rate}
                              onChange={(e) =>
                                setDraftField(service, 'rate', e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && dirty) {
                                  commitRow(service);
                                }
                              }}
                              aria-label={`Selling rate for ${service.name}`}
                              className={`w-24 h-9 pl-5 pr-2 text-right bg-slate-900 border rounded-md font-mono text-xs font-semibold tabular-nums text-[var(--app-highlight)] focus:border-cyan-400 focus:outline-none ${
                                dirty ? 'border-cyan-400' : 'border-white/15'
                              }`}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => nudgeRate(service, 5)}
                            aria-label={`Increase rate for ${service.name}`}
                            className="h-9 w-7 flex items-center justify-center border border-white/15 hover:bg-white/10 rounded-md text-[var(--app-text)] bg-slate-900"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            profit < 0
                              ? 'text-rose-300'
                              : marginPct < 20
                                ? 'text-[var(--app-highlight)]'
                                : 'text-[var(--app-accent-text)]'
                          }`}
                        >
                          {marginPct.toFixed(1)}%
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-[var(--app-text-muted)]">
                          {profit >= 0 ? '+' : ''}
                          {formatRate(profit)}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateService(service.id, { active: !service.active })
                          }
                          className={`text-xs font-medium hover:underline ${
                            service.active ? 'text-[var(--app-accent-text)]' : 'text-[var(--app-text-muted)]'
                          }`}
                        >
                          {service.active ? 'Active' : 'Paused'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {dirty ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => commitRow(service)}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-md"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => discardRow(service.id)}
                              className="px-2 py-1.5 text-xs font-medium text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">Synced</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rate adjustment history log */}
      <div className="rm-surface rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--app-border-soft)] flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-[var(--app-text)]">
            Recent rate changes
          </h3>
          <span className="text-xs text-[var(--app-text-muted)] tabular-nums">
            {rateAudit.length} logged
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                <th className="py-2.5 px-4 whitespace-nowrap">When</th>
                <th className="py-2.5 px-4">Service</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Previous</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">New Rate</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Delta</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border-soft)] text-xs">
              {rateAudit.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-[var(--app-text-muted)]">
                    No rate adjustments logged yet. Edit any service rate above to record history.
                  </td>
                </tr>
              ) : (
                rateAudit.slice(0, 12).map((entry) => {
                  const pctChange =
                    entry.oldRate > 0
                      ? ((entry.newRate - entry.oldRate) / entry.oldRate) * 100
                      : 0;
                  return (
                    <tr key={entry.id} className="rm-row">
                      <td className="py-3 px-4 font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-[var(--app-text)] font-medium min-w-[200px]">
                        {entry.serviceName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                        {formatRate(entry.oldRate)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[var(--app-highlight)] whitespace-nowrap">
                        {formatRate(entry.newRate)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                          pctChange >= 0 ? 'text-[var(--app-accent-text)]' : 'text-rose-300'
                        }`}
                      >
                        {pctChange >= 0 ? '+' : ''}
                        {pctChange.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRevertRate(entry)}
                          className="text-xs font-medium text-[var(--app-accent-text)] hover:underline"
                        >
                          Revert
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Service Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-service-title"
        >
          <div className="w-full max-w-lg rm-surface rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto text-[var(--app-text)]">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 id="add-service-title" className="text-base font-semibold">
                  Add new service (₹ INR)
                </h3>
                <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                  Publish a new service immediately to the order form and catalog.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close modal"
                className="h-8 w-8 flex items-center justify-center rounded-md text-[var(--app-text-muted)] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateService} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                  Service name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Instagram Story Views — Express"
                  className="w-full h-10 px-3 rm-input rounded-lg text-sm text-[var(--app-text)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Platform
                  </label>
                  <select
                    value={newPlatform}
                    onChange={(e) => setNewPlatform(e.target.value as Platform)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm text-[var(--app-text)]"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Followers"
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm text-[var(--app-text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Base cost / 1K (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Selling rate / 1K (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="1"
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-highlight)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Min quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newMin}
                    onChange={(e) => setNewMin(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Max quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newMax}
                    onChange={(e) => setNewMax(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Avg. delivery time
                  </label>
                  <input
                    type="text"
                    value={newAvgTime}
                    onChange={(e) => setNewAvgTime(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                    Guarantee
                  </label>
                  <input
                    type="text"
                    value={newRefill}
                    onChange={(e) => setNewRefill(e.target.value)}
                    className="w-full h-10 px-3 rm-input rounded-lg text-sm text-[var(--app-text)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Optional delivery details shown on the order screen."
                  className="w-full px-3 py-2 rm-input rounded-lg text-sm text-[var(--app-text)]"
                />
              </div>

              {modalError && (
                <p className="text-xs text-rose-200 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3 py-2">
                  {modalError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="h-10 px-4 text-sm font-medium text-[var(--app-text-muted)] border border-white/15 rounded-lg hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg"
                >
                  Publish service
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
