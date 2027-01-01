import { useState } from 'react';
import type { UserAccount, UserRole } from '../../types/smm';
import { formatCurrency, formatDateTime } from '../../lib/storage';

interface AdminUsersViewProps {
  users: UserAccount[];
  currentUserId: string;
  onAdjustBalance: (userId: string, delta: number, note: string) => void;
  onChangeRole: (userId: string, role: UserRole) => void;
}

export function AdminUsersView({
  users,
  currentUserId,
  onAdjustBalance,
  onChangeRole,
}: AdminUsersViewProps) {
  const [deltas, setDeltas] = useState<Record<string, string>>({});

  const applyDelta = (user: UserAccount, amount: number) => {
    if (!Number.isFinite(amount) || amount === 0) return;
    onAdjustBalance(
      user.id,
      amount,
      amount > 0 ? 'Admin wallet credit (₹)' : 'Admin wallet deduction (₹)',
    );
    setDeltas((prev) => ({ ...prev, [user.id]: '' }));
  };

  return (
    <div className="rm-surface rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--app-border-soft)]">
        <h2 className="text-base font-semibold text-[var(--app-text)]">
          Registered accounts
        </h2>
        <p className="mt-1 text-xs text-[var(--app-text-muted)]">
          Manage ₹ INR wallet credits and admin access permissions for all accounts.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
              <th className="py-3 px-4">Account</th>
              <th className="py-3 px-4 whitespace-nowrap">Provider</th>
              <th className="py-3 px-4 whitespace-nowrap">Role</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Spent (₹)</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Balance (₹)</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Adjust Wallet (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
            {users.map((account) => {
              const rawDelta = deltas[account.id] ?? '';
              const parsedDelta = Number(rawDelta);
              return (
                <tr key={account.id} className="rm-row">
                  <td className="py-3.5 px-4 min-w-[210px]">
                    <div className="font-medium text-[var(--app-text)]">
                      {account.name}
                    </div>
                    <div className="text-xs text-[var(--app-text-muted)] mt-0.5">
                      {account.email} · {formatDateTime(account.createdAt)}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                    {account.provider === 'google' ? 'Google' : 'Email'}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <select
                      value={account.role}
                      disabled={account.id === currentUserId}
                      onChange={(e) =>
                        onChangeRole(account.id, e.target.value as UserRole)
                      }
                      aria-label={`Role for ${account.email}`}
                      className="h-9 px-2.5 rm-input disabled:opacity-50 rounded-md text-xs text-[var(--app-text)]"
                    >
                      <option value="user">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                    {formatCurrency(account.totalSpent)}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[var(--app-accent-text)] whitespace-nowrap">
                    {formatCurrency(account.balance)}
                  </td>

                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="number"
                        step="50"
                        value={rawDelta}
                        onChange={(e) =>
                          setDeltas((prev) => ({
                            ...prev,
                            [account.id]: e.target.value,
                          }))
                        }
                        placeholder="+500 / -100"
                        aria-label={`Balance adjustment for ${account.email}`}
                        className="w-28 h-9 px-2 text-right rm-input rounded-md font-mono text-xs tabular-nums text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!rawDelta || !Number.isFinite(parsedDelta) || parsedDelta === 0}
                        onClick={() => applyDelta(account, parsedDelta)}
                        className="h-9 px-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-semibold rounded-md transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
