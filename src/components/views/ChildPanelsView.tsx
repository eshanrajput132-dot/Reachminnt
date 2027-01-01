import { useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, Globe, Server, ShieldCheck } from 'lucide-react';
import type { ChildPanelOrder, UserAccount } from '../../types/smm';
import { formatCurrency, formatDateTime } from '../../lib/storage';
import { ChildPanelStatusText } from '../StatusText';

interface ChildPanelsViewProps {
  user: UserAccount;
  childPanels: ChildPanelOrder[];
  onOrderChildPanel: (payload: {
    domain: string;
    adminUsername: string;
    monthlyPrice: number;
  }) => string | null;
  onGoToAddFunds: () => void;
}

const CHILD_PANEL_PRICE_INR = 1999;
const NS_RECORDS = ['ns1.reachmint-dns.com', 'ns2.reachmint-dns.com'];

export function ChildPanelsView({
  user,
  childPanels,
  onOrderChildPanel,
  onGoToAddFunds,
}: ChildPanelsViewProps) {
  const [domain, setDomain] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedNs, setCopiedNs] = useState<string | null>(null);

  const userPanels = useMemo(
    () => childPanels.filter((p) => p.userId === user.id),
    [childPanels, user.id],
  );
  const insufficientBalance = user.balance < CHILD_PANEL_PRICE_INR;

  const copyNs = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedNs(value);
      window.setTimeout(() => setCopiedNs(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanDomain = domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleanDomain || !cleanDomain.includes('.') || cleanDomain.length < 4) {
      setError('Enter a valid domain name (e.g. yourbrandpanel.com).');
      return;
    }
    if (adminUsername.trim().length < 3) {
      setError('Admin username must be at least 3 characters.');
      return;
    }
    if (adminPassword.length < 6) {
      setError('Admin password must be at least 6 characters.');
      return;
    }
    if (adminPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (insufficientBalance) {
      setError(
        `Insufficient balance. Add ${formatCurrency(CHILD_PANEL_PRICE_INR - user.balance)} via UPI first.`,
      );
      return;
    }

    const err = onOrderChildPanel({
      domain: cleanDomain,
      adminUsername: adminUsername.trim(),
      monthlyPrice: CHILD_PANEL_PRICE_INR,
    });
    if (err) {
      setError(err);
      return;
    }
    setDomain('');
    setAdminUsername('');
    setAdminPassword('');
    setConfirmPassword('');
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
              <Globe className="h-4 w-4" />
              <span>White-Label Reseller Panel</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">Child Panels</h2>
            <p className="text-xs sm:text-sm text-white/85">
              Launch your own branded SMM panel connected to ReachMint services with your custom domain and INR billing.
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-black/25 border border-white/20 shrink-0">
            <div className="text-[10px] uppercase text-white/75">Monthly Plan</div>
            <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
              {formatCurrency(CHILD_PANEL_PRICE_INR, 0)}
              <span className="text-xs font-normal text-white/80"> / mo</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
        <form onSubmit={handleSubmit} className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold">Order a Child Panel</h3>
            <p className="text-xs rm-muted mt-0.5">
              Point your domain nameservers first so setup activates quickly after ordering.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cp-domain" className="block text-xs font-medium rm-muted">
              Domain Name
            </label>
            <input
              id="cp-domain"
              type="text"
              value={domain}
              onChange={(e) => {
                setDomain(e.target.value);
                setError(null);
              }}
              placeholder="yourpanel.com"
              className="w-full h-10 px-3 rounded-lg rm-input text-sm font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cp-currency" className="block text-xs font-medium rm-muted">
                Panel Currency
              </label>
              <input
                id="cp-currency"
                type="text"
                value="INR (₹)"
                readOnly
                className="w-full h-10 px-3 rounded-lg rm-input text-sm opacity-80"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cp-user" className="block text-xs font-medium rm-muted">
                Admin Username
              </label>
              <input
                id="cp-user"
                type="text"
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="admin"
                className="w-full h-10 px-3 rounded-lg rm-input text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cp-pass" className="block text-xs font-medium rm-muted">
                Admin Password
              </label>
              <input
                id="cp-pass"
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full h-10 px-3 rounded-lg rm-input text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cp-pass-confirm" className="block text-xs font-medium rm-muted">
                Confirm Password
              </label>
              <input
                id="cp-pass-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full h-10 px-3 rounded-lg rm-input text-sm"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t rm-divider">
            <div className="text-sm">
              <span className="rm-muted">Price per month: </span>
              <span
                className="font-mono font-bold tabular-nums"
                style={{ color: 'var(--app-highlight)' }}
              >
                {formatCurrency(CHILD_PANEL_PRICE_INR, 0)}
              </span>
            </div>

            {insufficientBalance ? (
              <button
                type="button"
                onClick={onGoToAddFunds}
                className="h-10 px-5 rounded-xl text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950"
              >
                Add Funds (UPI)
              </button>
            ) : (
              <button
                type="submit"
                className="h-10 px-5 rounded-xl text-sm font-semibold hover:opacity-90"
                style={{
                  background: 'var(--app-cta-bg)',
                  color: 'var(--app-cta-text)',
                }}
              >
                Submit Child Panel Order
              </button>
            )}
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rm-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Server className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
              <span>Required Nameservers</span>
            </div>
            <p className="text-xs rm-muted">
              Update your domain registrar DNS settings to point to these nameservers:
            </p>
            <div className="space-y-2">
              {NS_RECORDS.map((ns) => (
                <div
                  key={ns}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg rm-input font-mono text-xs"
                >
                  <span className="truncate">{ns}</span>
                  <button
                    type="button"
                    onClick={() => copyNs(ns)}
                    className="p-1 rounded hover:bg-white/10 shrink-0"
                    aria-label={`Copy ${ns}`}
                  >
                    {copiedNs === ns ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 rm-muted" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rm-surface rounded-2xl p-5 space-y-2.5 text-xs rm-muted">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--app-text)]">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Included with Every Panel</span>
            </div>
            <p>• Free SSL certificate & custom branding</p>
            <p>• Full INR (₹) wallet & UPI QR support</p>
            <p>• Live API sync with ReachMint catalog</p>
            <p>• Dedicated support via Tickets & WhatsApp</p>
          </div>
        </aside>
      </div>

      {/* Existing Child Panel Orders */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-bold">Your Child Panels</h3>
        {userPanels.length === 0 ? (
          <div className="rounded-xl border border-dashed rm-divider p-6 text-center text-sm rm-muted">
            You have not ordered any child panels yet.
          </div>
        ) : (
          <div className="overflow-x-auto border rm-divider rounded-xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b rm-divider bg-black/15">
                  <th className="py-2.5 px-3.5 font-semibold">ID</th>
                  <th className="py-2.5 px-3.5 font-semibold">Domain</th>
                  <th className="py-2.5 px-3.5 font-semibold">Admin User</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Monthly</th>
                  <th className="py-2.5 px-3.5 font-semibold">Status</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y rm-divider">
                {userPanels.map((panel) => (
                  <tr key={panel.id} className="rm-row">
                    <td className="py-2.5 px-3.5 font-mono whitespace-nowrap">{panel.id}</td>
                    <td className="py-2.5 px-3.5 font-mono font-medium whitespace-nowrap">
                      {panel.domain}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">{panel.adminUsername}</td>
                    <td className="py-2.5 px-3.5 font-mono text-right tabular-nums whitespace-nowrap">
                      {formatCurrency(panel.monthlyPrice, 0)}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <ChildPanelStatusText status={panel.status} />
                    </td>
                    <td className="py-2.5 px-3.5 text-right rm-muted whitespace-nowrap">
                      {formatDateTime(panel.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
