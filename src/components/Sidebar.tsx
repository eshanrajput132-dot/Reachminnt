import {
  ClipboardList,
  Code2,
  Globe,
  IndianRupee,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  ListPlus,
  Lock,
  Palette,
  PlusCircle,
  QrCode,
  ReceiptText,
  RefreshCcw,
  Settings,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import type { AppView, UserAccount } from '../types/smm';
import { formatCurrency } from '../lib/storage';

interface SidebarProps {
  user: UserAccount;
  activeView: AppView;
  adminUnlocked: boolean;
  onSelectView: (view: AppView) => void;
  onLockAdmin: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userTicketsCount: number;
  openAdminTicketsCount: number;
  pendingOrdersCount: number;
  pendingDepositsCount: number;
}

interface NavItem {
  id: AppView;
  label: string;
  icon: typeof PlusCircle;
  count?: number;
}

export function Sidebar({
  user,
  activeView,
  adminUnlocked,
  onSelectView,
  onLockAdmin,
  mobileOpen,
  onCloseMobile,
  userTicketsCount,
  openAdminTicketsCount,
  pendingOrdersCount,
  pendingDepositsCount,
}: SidebarProps) {
  // User Panel menu — matches full SMM panel structure; Tickets shows live count (including 0)
  const userNav: NavItem[] = [
    { id: 'new_order', label: 'New Order', icon: PlusCircle },
    { id: 'mass_order', label: 'Mass Order', icon: ListPlus },
    { id: 'orders', label: 'Orders', icon: ClipboardList },
    { id: 'services', label: 'Services', icon: Layers },
    { id: 'add_funds', label: 'Add Funds', icon: IndianRupee },
    { id: 'tickets', label: 'Tickets', icon: LifeBuoy, count: userTicketsCount },
    { id: 'api', label: 'API', icon: Code2 },
    { id: 'refill', label: 'Refill', icon: RefreshCcw },
    { id: 'transactions', label: 'Transactions', icon: ReceiptText },
    { id: 'affiliates', label: 'Affiliates', icon: Link2 },
    { id: 'child_panels', label: 'Child Panels', icon: Globe },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  // Admin Panel menu — tap unlock removed; opened separately via ?panel=admin / #admin + passcode
  const adminNav: NavItem[] = [
    { id: 'admin_dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'admin_rates', label: 'Rate Manager', icon: SlidersHorizontal },
    {
      id: 'admin_upi',
      label: 'UPI & QR Settings',
      icon: QrCode,
      count: pendingDepositsCount > 0 ? pendingDepositsCount : undefined,
    },
    {
      id: 'admin_orders',
      label: 'Order Queue',
      icon: ClipboardList,
      count: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
    },
    {
      id: 'admin_tickets',
      label: 'Tickets',
      icon: LifeBuoy,
      count: openAdminTicketsCount > 0 ? openAdminTicketsCount : undefined,
    },
    { id: 'admin_users', label: 'Users', icon: Users },
    { id: 'admin_theme', label: 'Theme', icon: Palette },
  ];

  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderNavButton = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectView(item.id);
          onCloseMobile();
        }}
        style={
          isActive
            ? {
                backgroundColor: 'var(--app-sidebar-active-bg)',
                color: 'var(--app-sidebar-active-text)',
              }
            : undefined
        }
        className={`w-full h-10 px-3 flex items-center justify-between gap-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
          isActive
            ? 'shadow-md'
            : 'text-white/85 hover:bg-white/15 hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        {item.count !== undefined && (
          <span
            className={`font-mono text-xs tabular-nums font-semibold ${
              isActive ? '' : 'text-amber-300'
            }`}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div
      className="flex flex-col h-full text-white border-r border-white/10"
      style={{ background: 'var(--app-sidebar)' }}
    >
      <div className="h-14 px-5 flex items-center justify-between border-b border-white/15 shrink-0">
        <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap select-none">
          ReachMint
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden h-8 w-8 flex items-center justify-center rounded-md text-white/80 hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav
        className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-5"
        aria-label="Primary"
      >
        <div>
          <div className="px-3 mb-1.5 text-[11px] font-medium text-white/70">
            #1 Provider Panel
          </div>
          <div className="space-y-1">{userNav.map(renderNavButton)}</div>
        </div>

        {adminUnlocked && (
          <div className="pt-3 border-t border-white/15">
            <div className="px-3 mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-amber-200">
                Admin Panel
              </span>
              <button
                type="button"
                onClick={() => {
                  onLockAdmin();
                  onCloseMobile();
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-white/80 hover:text-white"
              >
                <Lock className="h-3 w-3" />
                <span>Lock</span>
              </button>
            </div>
            <div className="space-y-1">{adminNav.map(renderNavButton)}</div>
          </div>
        )}
      </nav>

      {/* Compact footer so nothing clips on mobile screens */}
      <div className="p-3.5 border-t border-white/15 shrink-0 space-y-2.5">
        <div className="flex items-center justify-between py-2 px-3 bg-black/25 border border-white/15 rounded-lg">
          <span className="text-xs text-white/80">INR Wallet</span>
          <span className="font-mono text-sm font-bold tabular-nums text-amber-300">
            {formatCurrency(user.balance)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectView('settings');
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 text-left rounded-lg p-1 hover:bg-white/10 transition-colors"
        >
          <div className="h-8 w-8 rounded-full bg-white/15 border border-white/25 flex items-center justify-center text-xs font-semibold text-white shrink-0">
            {initials || 'RM'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">
              {user.name}
            </div>
            <div className="text-[11px] text-white/70 truncate">
              {user.email}
            </div>
          </div>
          <Settings className="h-3.5 w-3.5 text-white/70 shrink-0 mr-1" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
