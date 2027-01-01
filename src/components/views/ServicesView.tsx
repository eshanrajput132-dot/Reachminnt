import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { PLATFORMS } from '../../data/seed';
import type { Platform, SmmService } from '../../types/smm';
import { formatNumber, formatRate } from '../../lib/storage';

interface ServicesViewProps {
  services: SmmService[];
  onOrderService: (serviceId: string) => void;
}

export function ServicesView({ services, onOrderService }: ServicesViewProps) {
  const [platformFilter, setPlatformFilter] = useState<Platform | 'All'>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (!s.active) return false;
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

        <div className="relative w-full sm:w-72 shrink-0">
          <Search className="h-4 w-4 text-[var(--app-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search service or ID…"
            aria-label="Search services"
            className="w-full h-10 pl-9 pr-3 rm-input rounded-lg text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="rm-surface rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                <th className="py-3 px-4 whitespace-nowrap">ID</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Rate / 1K (₹)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Min / Max</th>
                <th className="py-3 px-4 whitespace-nowrap">Avg. Time</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-[var(--app-text-muted)]">
                    No active services matched your search. Try clearing the filter.
                  </td>
                </tr>
              ) : (
                filtered.map((service) => (
                  <tr
                    key={service.id}
                    className="rm-row transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[var(--app-accent-text)] whitespace-nowrap">
                      {service.code}
                    </td>
                    <td className="py-3.5 px-4 min-w-[260px]">
                      <div className="font-medium text-[var(--app-text)]">
                        {service.name}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                        {service.platform} · {service.category} · {service.refill}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-[var(--app-accent-text)] whitespace-nowrap">
                      {formatRate(service.rate)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                      {formatNumber(service.minQty)} / {formatNumber(service.maxQty)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                      {service.avgTime}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOrderService(service.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors"
                      >
                        Order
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
