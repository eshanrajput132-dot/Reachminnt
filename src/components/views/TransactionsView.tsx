import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, IndianRupee, Search, Wallet } from 'lucide-react';
import type { DepositRequest, UserAccount, WalletTransaction } from '../../types/smm';
import { formatCurrency, formatDateTime } from '../../lib/storage';
import { DepositStatusText } from '../StatusText';

interface TransactionsViewProps {
  user: UserAccount;
  transactions: WalletTransaction[];
  depositRequests: DepositRequest[];
  onGoToAddFunds: () => void;
}

type TxnFilter = 'all' | 'deposit' | 'order' | 'refund' | 'admin_adjust';

export function TransactionsView({
  user,
  transactions,
  depositRequests,
  onGoToAddFunds,
}: TransactionsViewProps) {
  const [filter, setFilter] = useState<TxnFilter>('all');
  const [search, setSearch] = useState('');

  const userTxns = useMemo(
    () => transactions.filter((t) => t.userId === user.id),
    [transactions, user.id],
  );
  const userDeposits = useMemo(
    () => depositRequests.filter((d) => d.userId === user.id),
    [depositRequests, user.id],
  );

  const totals = useMemo(() => {
    let deposited = 0;
    let spent = 0;
    let refunded = 0;
    userTxns.forEach((t) => {
      if (t.type === 'deposit' && t.amount > 0) deposited += t.amount;
      if (t.type === 'order') spent += Math.abs(t.amount);
      if (t.type === 'refund' && t.amount > 0) refunded += t.amount;
    });
    return { deposited, spent, refunded };
  }, [userTxns]);

  const filteredTxns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return userTxns.filter((t) => {
      if (filter !== 'all' && t.type !== filter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q) ||
        (t.method ?? '').toLowerCase().includes(q)
      );
    });
  }, [userTxns, filter, search]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rm-surface rounded-2xl p-5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <IndianRupee className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] uppercase font-semibold rm-muted">Current Balance</div>
            <div
              className="font-mono text-xl font-bold tabular-nums truncate"
              style={{ color: 'var(--app-highlight)' }}
            >
              {formatCurrency(user.balance)}
            </div>
          </div>
        </div>

        <div className="rm-surface rounded-2xl p-5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] uppercase font-semibold rm-muted">Total Deposited</div>
            <div className="font-mono text-xl font-bold tabular-nums truncate">
              {formatCurrency(totals.deposited)}
            </div>
          </div>
        </div>

        <div className="rm-surface rounded-2xl p-5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
            <ArrowUpRight className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] uppercase font-semibold rm-muted">Total Order Spend</div>
            <div className="font-mono text-xl font-bold tabular-nums truncate">
              {formatCurrency(totals.spent)}
            </div>
          </div>
        </div>

        <div className="rm-surface rounded-2xl p-5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] uppercase font-semibold rm-muted">Total Refunded</div>
            <div className="font-mono text-xl font-bold tabular-nums truncate">
              {formatCurrency(totals.refunded)}
            </div>
          </div>
        </div>
      </div>

      {/* Wallet Transactions Table */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">Wallet Ledger (INR ₹)</h2>
            <p className="text-xs rm-muted mt-0.5">
              Every UPI credit, order charge, refund, and adjustment recorded in your account.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 rm-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, UTR, note…"
                className="h-9 pl-8 pr-3 rounded-lg rm-input text-xs w-48"
              />
            </div>
            <button
              type="button"
              onClick={onGoToAddFunds}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap"
              style={{
                background: 'var(--app-cta-bg)',
                color: 'var(--app-cta-text)',
              }}
            >
              Add Funds (UPI)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All'],
              ['deposit', 'Deposits'],
              ['order', 'Orders'],
              ['refund', 'Refunds'],
              ['admin_adjust', 'Adjustments'],
            ] as const
          ).map(([id, label]) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active ? 'border-transparent font-semibold' : 'rm-row'
                }`}
                style={
                  active
                    ? {
                        background: 'var(--app-tab-active)',
                        color: 'var(--app-tab-active-text)',
                      }
                    : { borderColor: 'var(--app-border)' }
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {filteredTxns.length === 0 ? (
          <div className="rounded-xl border border-dashed rm-divider p-8 text-center text-sm rm-muted">
            No transactions match this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto border rm-divider rounded-xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b rm-divider bg-black/15">
                  <th className="py-2.5 px-3.5 font-semibold">Txn ID</th>
                  <th className="py-2.5 px-3.5 font-semibold">Type</th>
                  <th className="py-2.5 px-3.5 font-semibold">Description</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Balance After</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y rm-divider">
                {filteredTxns.map((txn) => (
                  <tr key={txn.id} className="rm-row">
                    <td className="py-2.5 px-3.5 font-mono text-xs whitespace-nowrap">
                      {txn.id}
                    </td>
                    <td className="py-2.5 px-3.5 capitalize whitespace-nowrap rm-muted">
                      {txn.type.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 px-3.5 max-w-[300px] truncate">{txn.note}</td>
                    <td
                      className={`py-2.5 px-3.5 font-mono font-semibold text-right tabular-nums whitespace-nowrap ${
                        txn.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {txn.amount >= 0 ? '+' : ''}
                      {formatCurrency(txn.amount)}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-right tabular-nums whitespace-nowrap">
                      {formatCurrency(txn.balanceAfter)}
                    </td>
                    <td className="py-2.5 px-3.5 text-right rm-muted whitespace-nowrap">
                      {formatDateTime(txn.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* UPI Deposit Requests */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-bold">Recent UPI Deposit Requests</h3>
        {userDeposits.length === 0 ? (
          <div className="rounded-xl border border-dashed rm-divider p-6 text-center text-sm rm-muted">
            No UPI deposit requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto border rm-divider rounded-xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b rm-divider bg-black/15">
                  <th className="py-2.5 px-3.5 font-semibold">Request ID</th>
                  <th className="py-2.5 px-3.5 font-semibold">UTR / Ref</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-3.5 font-semibold">Status</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y rm-divider">
                {userDeposits.map((dep) => (
                  <tr key={dep.id} className="rm-row">
                    <td className="py-2.5 px-3.5 font-mono whitespace-nowrap">{dep.id}</td>
                    <td className="py-2.5 px-3.5 font-mono whitespace-nowrap">{dep.utr}</td>
                    <td className="py-2.5 px-3.5 font-mono font-semibold text-right tabular-nums whitespace-nowrap">
                      {formatCurrency(dep.amount)}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <DepositStatusText status={dep.status} />
                    </td>
                    <td className="py-2.5 px-3.5 text-right rm-muted whitespace-nowrap">
                      {formatDateTime(dep.createdAt)}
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
