import { useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, QrCode } from 'lucide-react';
import type {
  DepositRequest,
  UpiSettings,
  UserAccount,
  WalletTransaction,
} from '../../types/smm';
import { formatCurrency, formatDateTime } from '../../lib/storage';
import { DepositStatusText } from '../StatusText';

interface AddFundsViewProps {
  user: UserAccount;
  upiSettings: UpiSettings;
  depositRequests: DepositRequest[];
  transactions: WalletTransaction[];
  onSubmitDepositRequest: (amount: number, utr: string) => void;
}

const DEPOSIT_PRESETS = [100, 250, 500, 1000, 2500, 5000];

export function AddFundsView({
  user,
  upiSettings,
  depositRequests,
  transactions,
  onSubmitDepositRequest,
}: AddFundsViewProps) {
  const [amountRaw, setAmountRaw] = useState(String(Math.max(500, upiSettings.minDeposit)));
  const [utr, setUtr] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const userDeposits = useMemo(
    () => depositRequests.filter((d) => d.userId === user.id),
    [depositRequests, user.id],
  );
  const userTxns = useMemo(
    () => transactions.filter((t) => t.userId === user.id),
    [transactions, user.id],
  );

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(upiSettings.upiId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const val = Number(amountRaw);
    const cleanUtr = utr.trim().replace(/\s+/g, '');

    if (!Number.isFinite(val) || val < upiSettings.minDeposit || val > 200000) {
      setError(
        `Enter an amount between ${formatCurrency(upiSettings.minDeposit, 0)} and ₹2,00,000.`,
      );
      return;
    }
    if (!/^[a-zA-Z0-9]{10,22}$/.test(cleanUtr)) {
      setError('Enter a valid 12-digit UPI UTR / Reference number from your payment app.');
      return;
    }

    onSubmitDepositRequest(val, cleanUtr);
    setUtr('');
  };

  return (
    <div className="space-y-6">
      {/* Manual UPI QR + Submit UTR form */}
      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6 items-start">
        <section
          className="rounded-2xl p-6 text-white flex flex-col items-center text-center shadow-xl border border-white/15"
          style={{ background: 'var(--app-hero)' }}
        >
          <div className="text-xs font-medium text-emerald-50">
            Manual UPI QR · Fast Verification
          </div>
          <h2 className="mt-1 text-lg font-bold tracking-tight">
            {upiSettings.payeeName}
          </h2>

          <div className="mt-5 w-56 h-56 rounded-2xl bg-white p-3 flex items-center justify-center shadow-2xl">
            {upiSettings.qrImageDataUrl ? (
              <img
                src={upiSettings.qrImageDataUrl}
                alt={`UPI QR code for ${upiSettings.payeeName}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center px-4 text-slate-600">
                <QrCode className="h-16 w-16 mx-auto text-slate-500" />
                <div className="mt-2 text-xs leading-snug">
                  Pay directly to the UPI ID below
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/20">
            <span className="font-mono text-xs sm:text-sm font-medium truncate">
              {upiSettings.upiId}
            </span>
            <button
              type="button"
              onClick={copyUpiId}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="mt-4 text-xs text-emerald-50">
            Supported: PhonePe · Google Pay · Paytm · BHIM
          </div>
        </section>

        <form
          onSubmit={handleSubmit}
          className="rm-surface rounded-2xl p-5 sm:p-6 space-y-5"
          noValidate
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--app-text)]">
                Add funds via UPI (₹ INR)
              </h2>
              <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                Only manual UPI payments are accepted. Minimum deposit {formatCurrency(upiSettings.minDeposit, 0)}.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-[11px] text-[var(--app-text-muted)]">Current balance</div>
              <div className="font-mono text-lg font-semibold tabular-nums text-[var(--app-accent-text)]">
                {formatCurrency(user.balance)}
              </div>
            </div>
          </div>

          <div
            className="text-xs leading-relaxed rounded-xl px-4 py-3 border"
            style={{
              backgroundColor: 'var(--app-accent-soft)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-text)',
            }}
          >
            {upiSettings.instructions}
          </div>

          <div>
            <label
              htmlFor="deposit-amount"
              className="block text-sm font-medium text-[var(--app-text)] mb-1.5"
            >
              Amount paid (₹ INR)
            </label>
            <input
              id="deposit-amount"
              type="number"
              min={upiSettings.minDeposit}
              max={200000}
              step="1"
              value={amountRaw}
              onChange={(e) => {
                setAmountRaw(e.target.value);
                setError(null);
              }}
              className="w-full h-11 px-3.5 rm-input rounded-lg text-sm font-mono tabular-nums"
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {DEPOSIT_PRESETS.filter((p) => p >= upiSettings.minDeposit).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAmountRaw(String(preset));
                    setError(null);
                  }}
                  className="px-3 py-1.5 text-xs font-mono tabular-nums border rm-divider rm-row rounded-md transition-colors"
                >
                  ₹{preset.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="deposit-utr"
              className="block text-sm font-medium text-[var(--app-text)] mb-1.5"
            >
              UTR / Transaction Reference ID
            </label>
            <input
              id="deposit-utr"
              type="text"
              value={utr}
              onChange={(e) => {
                setUtr(e.target.value);
                setError(null);
              }}
              placeholder="e.g. 436019842751 (12 digits)"
              className="w-full h-11 px-3.5 rm-input rounded-lg text-sm font-mono"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm text-rose-200 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full h-11 px-4 rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            Submit UPI payment ({formatCurrency(Math.max(0, Number(amountRaw) || 0), 0)})
          </button>
        </form>
      </div>

      {/* User's UPI Deposit Requests + Wallet Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="rm-surface rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--app-border-soft)]">
            <h3 className="text-base font-semibold text-[var(--app-text)]">
              My UPI payment requests
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">UTR</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
                {userDeposits.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-4 text-center text-[var(--app-text-muted)]">
                      No UPI deposit requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  userDeposits.map((req) => (
                    <tr key={req.id} className="rm-row">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                        {formatDateTime(req.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[var(--app-accent-text)] whitespace-nowrap">
                        {req.utr}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[var(--app-text)] whitespace-nowrap">
                        {formatCurrency(req.amount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <DepositStatusText status={req.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rm-surface rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--app-border-soft)]">
            <h3 className="text-base font-semibold text-[var(--app-text)]">
              Wallet ledger
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
                {userTxns.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-4 text-center text-[var(--app-text-muted)]">
                      No wallet transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  userTxns.map((txn) => (
                    <tr key={txn.id} className="rm-row">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                        {formatDateTime(txn.createdAt)}
                      </td>
                      <td className="py-3 px-4 min-w-[160px]">
                        <div className="text-[var(--app-text)] text-xs">{txn.note}</div>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          txn.amount >= 0 ? 'text-[var(--app-accent-text)]' : 'text-[var(--app-text)]'
                        }`}
                      >
                        {txn.amount > 0
                          ? `+${formatCurrency(txn.amount)}`
                          : formatCurrency(txn.amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                        {formatCurrency(txn.balanceAfter)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
