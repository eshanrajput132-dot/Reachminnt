import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Gift,
  Link2,
  MessageCircle,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { AffiliatePayoutRequest, UserAccount } from '../../types/smm';
import { formatCurrency, formatDateTime } from '../../lib/storage';
import { DepositStatusText } from '../StatusText';

interface AffiliatesViewProps {
  user: UserAccount;
  payouts: AffiliatePayoutRequest[];
  onRequestPayout: (amount: number, method: 'wallet' | 'upi', upiId?: string) => string | null;
}

const MIN_PAYOUT_INR = 500;
const COMMISSION_PERCENT = 5;

export function AffiliatesView({ user, payouts, onRequestPayout }: AffiliatesViewProps) {
  const [copied, setCopied] = useState(false);
  const [method, setMethod] = useState<'wallet' | 'upi'>('wallet');
  const [upiId, setUpiId] = useState('');
  const [amountRaw, setAmountRaw] = useState(String(MIN_PAYOUT_INR));
  const [error, setError] = useState<string | null>(null);

  const referralUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://reachmint.in';
    return `${origin}/?ref=${user.id}`;
  }, [user.id]);

  const userPayouts = useMemo(
    () => payouts.filter((p) => p.userId === user.id),
    [payouts, user.id],
  );

  // Honest zero starting metrics since referrals are not yet connected to a backend tracker
  const availableEarnings = 0;

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join ReachMint — #1 Indian SMM Panel with instant UPI deposits & wholesale INR rates: ${referralUrl}`,
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handlePayoutSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const amt = Number(amountRaw);
    if (!Number.isFinite(amt) || amt < MIN_PAYOUT_INR) {
      setError(`Minimum payout is ${formatCurrency(MIN_PAYOUT_INR)}.`);
      return;
    }
    if (amt > availableEarnings) {
      setError('Insufficient available affiliate earnings.');
      return;
    }
    if (method === 'upi' && !upiId.includes('@')) {
      setError('Enter a valid UPI ID (e.g. yourname@ybl).');
      return;
    }
    const err = onRequestPayout(amt, method, method === 'upi' ? upiId.trim() : undefined);
    if (err) setError(err);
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
              <Gift className="h-4 w-4" />
              <span>Refer & Earn</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">Affiliate Program</h2>
            <p className="text-xs sm:text-sm text-white/85">
              Share your link and earn {COMMISSION_PERCENT}% commission on every verified UPI deposit from your referrals.
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-black/25 border border-white/20 shrink-0">
            <div className="text-[10px] uppercase text-white/75">Commission Rate</div>
            <div className="font-mono text-2xl font-bold text-amber-300">
              {COMMISSION_PERCENT}%
            </div>
          </div>
        </div>
      </section>

      {/* Referral Link Card */}
      <div className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Link2 className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
          <span>Your Referral Link</span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1 rm-input rounded-lg px-3.5 py-2.5 font-mono text-xs sm:text-sm break-all">
            {referralUrl}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="h-10 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
              style={{
                background: 'var(--app-cta-bg)',
                color: 'var(--app-cta-text)',
              }}
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-whatsapp-btn="true"
              className="h-10 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-[#22c55e] hover:bg-[#16a34a] text-white transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Share</span>
            </a>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rm-surface rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs rm-muted">
            <Users className="h-4 w-4" />
            <span>Total Referrals</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">0</div>
        </div>
        <div className="rm-surface rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs rm-muted">
            <TrendingUp className="h-4 w-4" />
            <span>Conversion Rate</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">0%</div>
        </div>
        <div className="rm-surface rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs rm-muted">
            <Wallet className="h-4 w-4" />
            <span>Available Earnings</span>
          </div>
          <div
            className="mt-2 font-mono text-2xl font-bold tabular-nums"
            style={{ color: 'var(--app-highlight)' }}
          >
            {formatCurrency(availableEarnings)}
          </div>
        </div>
        <div className="rm-surface rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs rm-muted">
            <Gift className="h-4 w-4" />
            <span>Minimum Payout</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {formatCurrency(MIN_PAYOUT_INR, 0)}
          </div>
        </div>
      </div>

      {/* How It Works + Payout Request */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold">How Affiliate Earnings Work</h3>
          <ol className="space-y-3 text-sm">
            {[
              ['1. Share your link', 'Send your referral link to creators, resellers, or WhatsApp groups.'],
              ['2. They sign up & deposit', 'When a referred user adds INR funds via UPI, your commission tracks automatically.'],
              ['3. Withdraw anytime', `Once you reach ${formatCurrency(MIN_PAYOUT_INR, 0)}, transfer earnings to your ReachMint wallet or UPI.`],
            ].map(([title, desc]) => (
              <li key={title} className="p-3.5 rounded-xl border rm-divider bg-black/10">
                <div className="font-semibold" style={{ color: 'var(--app-accent-text)' }}>
                  {title}
                </div>
                <p className="text-xs rm-muted mt-1">{desc}</p>
              </li>
            ))}
          </ol>
        </div>

        <form onSubmit={handlePayoutSubmit} className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold">Request Affiliate Payout</h3>
            <p className="text-xs rm-muted mt-0.5">
              Minimum withdrawal {formatCurrency(MIN_PAYOUT_INR, 0)} to Wallet or UPI.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['wallet', 'upi'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setMethod(opt)}
                className={`h-9 rounded-lg text-xs font-semibold border ${
                  method === opt ? 'border-transparent' : 'rm-row'
                }`}
                style={
                  method === opt
                    ? {
                        background: 'var(--app-tab-active)',
                        color: 'var(--app-tab-active-text)',
                      }
                    : { borderColor: 'var(--app-border)' }
                }
              >
                {opt === 'wallet' ? 'Wallet Credit (₹)' : 'UPI Payout'}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="aff-amount" className="block text-xs font-medium rm-muted">
              Amount (INR ₹)
            </label>
            <input
              id="aff-amount"
              type="number"
              min={MIN_PAYOUT_INR}
              value={amountRaw}
              onChange={(e) => {
                setAmountRaw(e.target.value);
                setError(null);
              }}
              className="w-full h-10 px-3 rounded-lg rm-input text-sm font-mono"
            />
          </div>

          {method === 'upi' && (
            <div className="space-y-1.5">
              <label htmlFor="aff-upi" className="block text-xs font-medium rm-muted">
                UPI ID
              </label>
              <input
                id="aff-upi"
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@ybl"
                className="w-full h-10 px-3 rounded-lg rm-input text-sm font-mono"
              />
            </div>
          )}

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={availableEarnings < MIN_PAYOUT_INR}
            className="w-full h-10 rounded-xl text-sm font-semibold disabled:opacity-45"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            Request Payout
          </button>

          {userPayouts.length > 0 && (
            <div className="pt-3 border-t rm-divider space-y-2">
              {userPayouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs border rm-divider rounded-lg px-3 py-2"
                >
                  <div>
                    <div className="font-mono font-medium">{p.id}</div>
                    <div className="rm-muted">{formatDateTime(p.createdAt)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold">{formatCurrency(p.amount)}</div>
                    <DepositStatusText status={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
