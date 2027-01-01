import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Layers, ListPlus, Trash2 } from 'lucide-react';
import type { SmmService, UserAccount } from '../../types/smm';
import { calcCharge, formatCurrency, formatNumber, formatRate } from '../../lib/storage';

export interface MassOrderItem {
  serviceId: string;
  link: string;
  quantity: number;
}

interface MassOrderViewProps {
  user: UserAccount;
  services: SmmService[];
  onPlaceMassOrders: (items: MassOrderItem[]) => { created: number; totalCharge: number };
  onGoToAddFunds: () => void;
  onGoToOrders: () => void;
}

interface ParsedRow {
  lineNumber: number;
  raw: string;
  service: SmmService | null;
  link: string;
  quantity: number;
  charge: number;
  error: string | null;
}

export function MassOrderView({
  user,
  services,
  onPlaceMassOrders,
  onGoToAddFunds,
  onGoToOrders,
}: MassOrderViewProps) {
  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const [rawText, setRawText] = useState('');
  const [feedback, setFeedback] = useState<{ created: number; totalCharge: number } | null>(
    null,
  );

  const parsedRows = useMemo<ParsedRow[]>(() => {
    const lines = rawText
      .split('\n')
      .map((line, index) => ({ line: line.trim(), lineNumber: index + 1 }))
      .filter((item) => item.line.length > 0);

    return lines.map(({ line, lineNumber }) => {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length !== 3) {
        return {
          lineNumber,
          raw: line,
          service: null,
          link: '',
          quantity: 0,
          charge: 0,
          error: 'Use format: service_id | link | quantity',
        };
      }

      const code = Number(parts[0]);
      const link = parts[1];
      const qty = Math.floor(Number(parts[2]));
      const service = activeServices.find((s) => s.code === code) ?? null;

      if (!service) {
        return {
          lineNumber,
          raw: line,
          service: null,
          link,
          quantity: Number.isFinite(qty) ? qty : 0,
          charge: 0,
          error: `Service ID "${parts[0]}" not found or inactive`,
        };
      }
      if (!link || link.length < 5) {
        return {
          lineNumber,
          raw: line,
          service,
          link,
          quantity: qty,
          charge: 0,
          error: 'Enter a valid target link or username URL',
        };
      }
      if (!Number.isFinite(qty) || qty < service.minQty || qty > service.maxQty) {
        return {
          lineNumber,
          raw: line,
          service,
          link,
          quantity: Number.isFinite(qty) ? qty : 0,
          charge: 0,
          error: `Qty must be ${formatNumber(service.minQty)}–${formatNumber(service.maxQty)}`,
        };
      }

      return {
        lineNumber,
        raw: line,
        service,
        link,
        quantity: qty,
        charge: calcCharge(qty, service.rate),
        error: null,
      };
    });
  }, [rawText, activeServices]);

  const validRows = useMemo(
    () => parsedRows.filter((row) => !row.error && row.service),
    [parsedRows],
  );
  const invalidCount = parsedRows.length - validRows.length;
  const totalCharge = useMemo(
    () => validRows.reduce((sum, row) => sum + row.charge, 0),
    [validRows],
  );
  const insufficientBalance = totalCharge > user.balance;

  const insertSample = () => {
    const sample1 = activeServices[0];
    const sample2 = activeServices[1] ?? activeServices[0];
    if (!sample1) return;
    const lines = [
      `${sample1.code} | https://instagram.com/example_creator | ${Math.max(sample1.minQty, 500)}`,
      `${sample2.code} | https://instagram.com/p/example_post | ${Math.max(sample2.minQty, 500)}`,
    ];
    setRawText(lines.join('\n'));
    setFeedback(null);
  };

  const handleSubmit = () => {
    if (validRows.length === 0 || insufficientBalance) return;
    const items: MassOrderItem[] = validRows.map((row) => ({
      serviceId: row.service!.id,
      link: row.link,
      quantity: row.quantity,
    }));
    const result = onPlaceMassOrders(items);
    if (result.created > 0) {
      setFeedback(result);
      setRawText('');
    }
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
              <ListPlus className="h-4 w-4" />
              <span>Bulk Ordering</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">Mass Order</h2>
            <p className="text-xs sm:text-sm text-white/85">
              Place dozens of orders in one submission using INR (₹) wallet balance.
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-black/25 border border-white/20 shrink-0">
            <div className="text-[10px] uppercase text-white/75">Available Balance</div>
            <div className="font-mono text-lg font-bold text-amber-300 tabular-nums">
              {formatCurrency(user.balance)}
            </div>
          </div>
        </div>
      </section>

      {feedback && (
        <div className="rm-surface rounded-xl p-4 border-emerald-500/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <span>
              Created <strong>{feedback.created}</strong> orders totaling{' '}
              <strong className="font-mono">{formatCurrency(feedback.totalCharge)}</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToOrders}
            className="text-xs font-semibold underline underline-offset-2"
            style={{ color: 'var(--app-accent-text)' }}
          >
            View Orders
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold">One order per line</h3>
              <p className="text-xs rm-muted mt-0.5">
                Format: <span className="font-mono">service_id | link | quantity</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={insertSample}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border hover:bg-white/10"
                style={{ borderColor: 'var(--app-border)' }}
              >
                Insert sample
              </button>
              {rawText && (
                <button
                  type="button"
                  onClick={() => {
                    setRawText('');
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border hover:bg-white/10 rm-muted"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              if (feedback) setFeedback(null);
            }}
            rows={8}
            placeholder={'101 | https://instagram.com/yourhandle | 1000\n102 | https://instagram.com/p/yourpost | 500'}
            className="w-full rounded-xl p-3.5 rm-input font-mono text-xs sm:text-sm leading-relaxed resize-y"
          />

          {parsedRows.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Live Order Preview ({parsedRows.length} lines)</span>
                {invalidCount > 0 && (
                  <span className="text-rose-400">{invalidCount} invalid</span>
                )}
              </div>
              <div className="overflow-x-auto border rm-divider rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b rm-divider bg-black/15">
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Service</th>
                      <th className="py-2 px-3">Qty</th>
                      <th className="py-2 px-3 text-right">Charge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y rm-divider">
                    {parsedRows.map((row) => (
                      <tr key={row.lineNumber}>
                        <td className="py-2 px-3 font-mono rm-muted">{row.lineNumber}</td>
                        <td className="py-2 px-3 max-w-[260px]">
                          {row.error ? (
                            <div className="flex items-start gap-1.5 text-rose-400">
                              <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                              <span>{row.error}</span>
                            </div>
                          ) : (
                            <div className="truncate font-medium">
                              #{row.service?.code} · {row.service?.name}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums">
                          {row.quantity > 0 ? formatNumber(row.quantity) : '—'}
                        </td>
                        <td className="py-2 px-3 font-mono text-right tabular-nums whitespace-nowrap">
                          {row.error ? '—' : formatCurrency(row.charge)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t rm-divider">
            <div className="text-sm">
              <span className="rm-muted">Total valid charge: </span>
              <span
                className="font-mono font-bold tabular-nums"
                style={{ color: 'var(--app-highlight)' }}
              >
                {formatCurrency(totalCharge)}
              </span>
            </div>

            {insufficientBalance && validRows.length > 0 ? (
              <button
                type="button"
                onClick={onGoToAddFunds}
                className="h-10 px-5 rounded-xl text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
              >
                Add Funds via UPI
              </button>
            ) : (
              <button
                type="button"
                disabled={validRows.length === 0}
                onClick={handleSubmit}
                className="h-10 px-5 rounded-xl text-sm font-semibold disabled:opacity-45 hover:opacity-90 transition-opacity"
                style={{
                  background: 'var(--app-cta-bg)',
                  color: 'var(--app-cta-text)',
                }}
              >
                Submit {validRows.length} Valid Order{validRows.length === 1 ? '' : 's'}
              </button>
            )}
          </div>
        </div>

        {/* Service ID Quick Reference */}
        <aside className="rm-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Layers className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
            <span>Service ID Quick Guide</span>
          </div>
          <p className="text-xs rm-muted">
            Use these numeric IDs in your mass order lines. Click any service to append a starter line.
          </p>
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {activeServices.slice(0, 12).map((srv) => (
              <button
                key={srv.id}
                type="button"
                onClick={() => {
                  const line = `${srv.code} | https://example.com/link | ${srv.minQty}`;
                  setRawText((prev) => (prev.trim() ? `${prev.trim()}\n${line}` : line));
                }}
                className="w-full text-left p-2.5 rounded-xl border rm-divider rm-row transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className="font-mono font-bold"
                    style={{ color: 'var(--app-accent-text)' }}
                  >
                    ID {srv.code}
                  </span>
                  <span className="font-mono font-semibold" style={{ color: 'var(--app-highlight)' }}>
                    {formatRate(srv.rate)} / 1K
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium truncate">{srv.name}</div>
                <div className="text-[11px] rm-muted">
                  Min {formatNumber(srv.minQty)} · Max {formatNumber(srv.maxQty)}
                </div>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
