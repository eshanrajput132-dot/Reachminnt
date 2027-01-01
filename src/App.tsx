/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { Menu } from 'lucide-react';
import { auth } from './lib/firebase';
import type {
  AffiliatePayoutRequest,
  AppView,
  ChildPanelOrder,
  DepositRequest,
  OrderStatus,
  RateAuditEntry,
  RefillRequest,
  SmmOrder,
  SmmService,
  SupportTicket,
  ThemeId,
  TicketCategory,
  TicketMessage,
  TicketStatus,
  ToastMessage,
  UpiSettings,
  UserAccount,
  UserRole,
  WalletTransaction,
} from './types/smm';
import { DEFAULT_UPI_SETTINGS, INITIAL_SERVICES } from './data/seed';
import { generateSalt, hashPassword } from './lib/crypto';
import {
  calcCharge,
  formatCurrency,
  formatRate,
  generateApiKey,
  loadAdminUnlocked,
  loadAffiliatePayouts,
  loadApiKeys,
  loadChildPanels,
  loadDepositRequests,
  loadOrders,
  loadRateAudit,
  loadRefills,
  loadServices,
  loadSessionUserId,
  loadTheme,
  loadTickets,
  loadTransactions,
  loadUpiSettings,
  loadUsers,
  roundMoney,
  roundRate,
  saveAdminUnlocked,
  saveAffiliatePayouts,
  saveApiKeys,
  saveChildPanels,
  saveDepositRequests,
  saveOrders,
  saveRateAudit,
  saveRefills,
  saveServices,
  saveSessionUserId,
  saveTheme,
  saveTickets,
  saveTransactions,
  saveUpiSettings,
  saveUsers,
} from './lib/storage';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { AdminUnlockModal } from './components/AdminUnlockModal';
import { ToastStack } from './components/Toast';
import { WhatsAppButton } from './components/WhatsAppButton';
import { DashboardView } from './components/views/DashboardView';
import { NewOrderView } from './components/views/NewOrderView';
import { MassOrderView, type MassOrderItem } from './components/views/MassOrderView';
import { ServicesView } from './components/views/ServicesView';
import { OrdersView } from './components/views/OrdersView';
import { AddFundsView } from './components/views/AddFundsView';
import { TicketsView } from './components/views/TicketsView';
import { ApiDocsView } from './components/views/ApiDocsView';
import { RefillView } from './components/views/RefillView';
import { TransactionsView } from './components/views/TransactionsView';
import { AffiliatesView } from './components/views/AffiliatesView';
import { ChildPanelsView } from './components/views/ChildPanelsView';
import { SettingsView } from './components/views/SettingsView';
import { AdminRatesView } from './components/views/AdminRatesView';
import { AdminOrdersView } from './components/views/AdminOrdersView';
import { AdminUpiView } from './components/views/AdminUpiView';
import { AdminTicketsView } from './components/views/AdminTicketsView';
import { AdminUsersView } from './components/views/AdminUsersView';
import { AdminThemeView } from './components/views/AdminThemeView';

// Salted SHA-256 verifier for the hidden admin unlock dialog
const ADMIN_PASS_SALT = 'rm_gate_salt_v3';
const ADMIN_PASS_HASH_PROMISE = hashPassword('eshaanrajput47', ADMIN_PASS_SALT);

const VIEW_META: Record<AppView, { section: string; title: string }> = {
  new_order: { section: '#1 Provider', title: 'New Order' },
  mass_order: { section: '#1 Provider', title: 'Mass Order' },
  services: { section: '#1 Provider', title: 'Services' },
  orders: { section: '#1 Provider', title: 'Orders' },
  add_funds: { section: '#1 Provider', title: 'Add Funds' },
  tickets: { section: 'Support', title: 'Tickets' },
  api: { section: 'Developer', title: 'API Documentation' },
  refill: { section: 'Orders', title: 'Refill' },
  transactions: { section: 'Wallet', title: 'Transactions' },
  affiliates: { section: 'Growth', title: 'Affiliates' },
  child_panels: { section: 'Reseller', title: 'Child Panels' },
  settings: { section: 'Account', title: 'Settings' },
  admin_dashboard: { section: 'Admin Panel', title: 'Overview' },
  admin_rates: { section: 'Admin Panel', title: 'Rate Manager' },
  admin_upi: { section: 'Admin Panel', title: 'UPI & QR Settings' },
  admin_orders: { section: 'Admin Panel', title: 'Order Queue' },
  admin_tickets: { section: 'Admin Panel', title: 'Tickets' },
  admin_users: { section: 'Admin Panel', title: 'Users' },
  admin_theme: { section: 'Admin Panel', title: 'Theme' },
};

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(() => loadTheme());
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => loadAdminUnlocked());
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [services, setServices] = useState<SmmService[]>([]);
  const [orders, setOrders] = useState<SmmOrder[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [rateAudit, setRateAudit] = useState<RateAuditEntry[]>([]);
  const [upiSettings, setUpiSettings] = useState<UpiSettings>(DEFAULT_UPI_SETTINGS);
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [refills, setRefills] = useState<RefillRequest[]>([]);
  const [childPanels, setChildPanels] = useState<ChildPanelOrder[]>([]);
  const [affiliatePayouts, setAffiliatePayouts] = useState<AffiliatePayoutRequest[]>([]);
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('new_order');
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Apply theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  // Live cross-device theme sync (Admin phone -> all User phones in real time)
  useEffect(() => {
    const validThemes: ReadonlyArray<ThemeId> = [
      'emerald',
      'sunset',
      'light',
      'ocean',
      'midnight',
      'cyber',
      'crimson',
      'lavender',
      'sand',
    ];
    const applyIfValid = (val: unknown) => {
      if (typeof val === 'string' && validThemes.includes(val as ThemeId)) {
        setTheme((prev) => (prev === val ? prev : (val as ThemeId)));
      }
    };

    const fetchTheme = async () => {
      try {
        const res = await fetch('/api/theme', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { theme?: unknown };
        applyIfValid(data.theme);
      } catch {
        // Ignore transient offline errors
      }
    };

    void fetchTheme();

    let source: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      source = new EventSource('/api/theme/stream');
      source.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as { theme?: unknown };
          applyIfValid(data.theme);
        } catch {
          // Ignore malformed event
        }
      };
    }

    // Fallback poll for mobile proxies that buffer SSE
    const pollTimer = window.setInterval(() => {
      void fetchTheme();
    }, 8000);

    return () => {
      if (source) source.close();
      window.clearInterval(pollTimer);
    };
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  const handleChangeTheme = useCallback(
    async (nextTheme: ThemeId) => {
      setTheme(nextTheme);
      saveTheme(nextTheme);
      try {
        const res = await fetch('/api/theme', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'ReachMint',
          },
          body: JSON.stringify({ theme: nextTheme }),
        });
        if (!res.ok) {
          pushToast('Theme updated on this device, but global sync failed.', 'error');
          return;
        }
        pushToast(`Theme "${nextTheme}" applied live for all users.`);
      } catch {
        pushToast('Theme updated on this device (offline).', 'info');
      }
    },
    [pushToast],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [loadedUsers] = await Promise.all([loadUsers()]);
      if (!active) return;
      setUsers(loadedUsers);
      setServices(loadServices());
      setOrders(loadOrders());
      setTransactions(loadTransactions());
      setRateAudit(loadRateAudit());
      setUpiSettings(loadUpiSettings());
      setDepositRequests(loadDepositRequests());
      setTickets(loadTickets());
      setRefills(loadRefills());
      setChildPanels(loadChildPanels());
      setAffiliatePayouts(loadAffiliatePayouts());
      setApiKeys(loadApiKeys());

      const sessionId = loadSessionUserId();
      if (sessionId && loadedUsers.some((u) => u.id === sessionId)) {
        setCurrentUserId(sessionId);
        setActiveView('new_order');
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveUsers(users);
  }, [hydrated, users]);

  useEffect(() => {
    if (!hydrated) return;
    saveServices(services);
  }, [hydrated, services]);

  useEffect(() => {
    if (!hydrated) return;
    saveOrders(orders);
  }, [hydrated, orders]);

  useEffect(() => {
    if (!hydrated) return;
    saveTransactions(transactions);
  }, [hydrated, transactions]);

  useEffect(() => {
    if (!hydrated) return;
    saveRateAudit(rateAudit);
  }, [hydrated, rateAudit]);

  useEffect(() => {
    if (!hydrated) return;
    saveDepositRequests(depositRequests);
  }, [hydrated, depositRequests]);

  useEffect(() => {
    if (!hydrated) return;
    saveTickets(tickets);
  }, [hydrated, tickets]);

  useEffect(() => {
    if (!hydrated) return;
    saveRefills(refills);
  }, [hydrated, refills]);

  useEffect(() => {
    if (!hydrated) return;
    saveChildPanels(childPanels);
  }, [hydrated, childPanels]);

  useEffect(() => {
    if (!hydrated) return;
    saveAffiliatePayouts(affiliatePayouts);
  }, [hydrated, affiliatePayouts]);

  useEffect(() => {
    if (!hydrated) return;
    saveApiKeys(apiKeys);
  }, [hydrated, apiKeys]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? null,
    [users, currentUserId],
  );

  // Ensure signed-in user always has a local API key generated
  useEffect(() => {
    if (!hydrated || !currentUser) return;
    if (!apiKeys[currentUser.id]) {
      setApiKeys((prev) => ({
        ...prev,
        [currentUser.id]: generateApiKey(),
      }));
    }
  }, [hydrated, currentUser, apiKeys]);

  // Open Admin passcode modal cleanly via ?panel=admin, #admin, /admin, or /admin.html (works before or after login)
  useEffect(() => {
    if (!hydrated) return;
    const checkAdminRoute = () => {
      if (adminUnlocked && currentUser) return;
      const params = new URLSearchParams(window.location.search);
      const pathName = window.location.pathname.toLowerCase();
      const wantsAdmin =
        params.get('panel') === 'admin' ||
        window.location.hash === '#admin' ||
        pathName === '/admin' ||
        pathName === '/admin.html';
      if (wantsAdmin) {
        setAdminModalOpen(true);
      }
    };
    checkAdminRoute();
    window.addEventListener('hashchange', checkAdminRoute);
    return () => window.removeEventListener('hashchange', checkAdminRoute);
  }, [hydrated, currentUser, adminUnlocked]);

  // Guard hidden admin views strictly behind adminUnlocked
  useEffect(() => {
    if (!currentUser) return;
    const isAdminView =
      activeView === 'admin_dashboard' ||
      activeView === 'admin_rates' ||
      activeView === 'admin_orders' ||
      activeView === 'admin_upi' ||
      activeView === 'admin_tickets' ||
      activeView === 'admin_users' ||
      activeView === 'admin_theme';
    if (isAdminView && !adminUnlocked) {
      setActiveView('new_order');
    }
  }, [currentUser, activeView, adminUnlocked]);

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Pending').length,
    [orders],
  );
  const pendingDepositsCount = useMemo(
    () => depositRequests.filter((d) => d.status === 'Pending').length,
    [depositRequests],
  );
  const userTicketsCount = useMemo(
    () =>
      currentUser
        ? tickets.filter((t) => t.userId === currentUser.id).length
        : 0,
    [tickets, currentUser],
  );
  const openAdminTicketsCount = useMemo(
    () => tickets.filter((t) => t.status === 'Open').length,
    [tickets],
  );

  const handleVerifyAdminPasscode = useCallback(
    async (passcode: string): Promise<boolean> => {
      const [expected, entered] = await Promise.all([
        ADMIN_PASS_HASH_PROMISE,
        hashPassword(passcode, ADMIN_PASS_SALT),
      ]);
      if (entered === expected) {
        if (!currentUser) {
          const adminAccount = users.find((u) => u.role === 'admin') ?? users[0];
          if (adminAccount) {
            setCurrentUserId(adminAccount.id);
            saveSessionUserId(adminAccount.id);
          }
        }
        setAdminUnlocked(true);
        saveAdminUnlocked(true);
        setAdminModalOpen(false);
        setActiveView('admin_rates');
        pushToast('Admin panel unlocked.', 'info');
        return true;
      }
      return false;
    },
    [currentUser, users, pushToast],
  );

  const handleLockAdmin = useCallback(() => {
    setAdminUnlocked(false);
    saveAdminUnlocked(false);
    setActiveView('new_order');
    pushToast('Admin panel locked and hidden.', 'info');
  }, [pushToast]);

  const handleLogin = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      const account = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!account) {
        return 'No account found with that email address.';
      }
      if (account.provider === 'google' && !account.passwordHash) {
        return 'This account uses Google sign-in. Choose Continue with Google.';
      }
      const computed = await hashPassword(password, account.salt ?? '');
      if (computed !== account.passwordHash) {
        return 'Incorrect password. Please try again.';
      }
      setCurrentUserId(account.id);
      saveSessionUserId(account.id);
      // Keep admin panel hidden on login until explicitly unlocked via passcode
      setAdminUnlocked(false);
      saveAdminUnlocked(false);
      setActiveView('new_order');
      pushToast(`Signed in as ${account.name}`, 'info');
      return null;
    },
    [users, pushToast],
  );

  const handleSignup = useCallback(
    async (name: string, email: string, password: string): Promise<string | null> => {
      const exists = users.some((u) => u.email.toLowerCase() === email.toLowerCase());
      if (exists) {
        return 'An account with this email already exists. Try logging in instead.';
      }
      const salt = generateSalt();
      const passwordHash = await hashPassword(password, salt);
      const now = new Date().toISOString();
      const newUser: UserAccount = {
        id: `usr_${Date.now()}`,
        name,
        email: email.toLowerCase(),
        passwordHash,
        salt,
        provider: 'email',
        role: 'user',
        balance: 0,
        totalSpent: 0,
        createdAt: now,
      };

      setUsers((prev) => [...prev, newUser]);
      setCurrentUserId(newUser.id);
      saveSessionUserId(newUser.id);
      setAdminUnlocked(false);
      saveAdminUnlocked(false);
      setActiveView('new_order');
      pushToast('Account created. Balance starts at ₹0.00 — add funds via UPI.');
      return null;
    },
    [users, pushToast],
  );

  const handleGoogleAuth = useCallback(
    (email: string, name: string) => {
      const cleanEmail = email.toLowerCase();
      const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        setCurrentUserId(existing.id);
        saveSessionUserId(existing.id);
        setAdminUnlocked(false);
        saveAdminUnlocked(false);
        setActiveView('new_order');
        pushToast(`Signed in with Google as ${existing.name}`, 'info');
        return;
      }

      const now = new Date().toISOString();
      const newUser: UserAccount = {
        id: `usr_g_${Date.now()}`,
        name,
        email: cleanEmail,
        provider: 'google',
        role: 'user',
        balance: 0,
        totalSpent: 0,
        createdAt: now,
      };

      setUsers((prev) => [...prev, newUser]);
      setCurrentUserId(newUser.id);
      saveSessionUserId(newUser.id);
      setAdminUnlocked(false);
      saveAdminUnlocked(false);
      setActiveView('new_order');
      pushToast(`Signed in with Google as ${name}. Balance starts at ₹0.00.`);
    },
    [users, pushToast],
  );

  const handleSignOut = useCallback(() => {
    void firebaseSignOut(auth).catch(() => {});
    setCurrentUserId(null);
    saveSessionUserId(null);
    setAdminUnlocked(false);
    saveAdminUnlocked(false);
    setMobileMenuOpen(false);
  }, []);

  const handleUpdateProfile = useCallback(
    (name: string) => {
      if (!currentUser) return;
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, name } : u)),
      );
      pushToast('Profile name updated.');
    },
    [currentUser, pushToast],
  );

  const handleUpdateSettings = useCallback(
    (
      updates: Partial<
        Pick<UserAccount, 'timezone' | 'username' | 'twoFactorEnabled' | 'whatsappNumber'>
      >,
      message?: string,
    ) => {
      if (!currentUser) return;
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, ...updates } : u)),
      );
      if (message) pushToast(message);
    },
    [currentUser, pushToast],
  );

  const handleChangeEmail = useCallback(
    async (newEmail: string, currentPassword: string): Promise<string | null> => {
      if (!currentUser) return 'Not signed in.';
      const cleanEmail = newEmail.trim().toLowerCase();
      if (users.some((u) => u.id !== currentUser.id && u.email.toLowerCase() === cleanEmail)) {
        return 'That email address is already registered.';
      }
      if (currentUser.provider === 'email') {
        const check = await hashPassword(currentPassword, currentUser.salt ?? '');
        if (check !== currentUser.passwordHash) {
          return 'Current password is incorrect.';
        }
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, email: cleanEmail } : u)),
      );
      pushToast('Email address updated.');
      return null;
    },
    [currentUser, users, pushToast],
  );

  const handleChangePassword = useCallback(
    async (currentPassword: string, nextPassword: string): Promise<string | null> => {
      if (!currentUser || currentUser.provider !== 'email') return 'Not supported.';
      const check = await hashPassword(currentPassword, currentUser.salt ?? '');
      if (check !== currentUser.passwordHash) {
        return 'Current password is incorrect.';
      }
      const newSalt = generateSalt();
      const newHash = await hashPassword(nextPassword, newSalt);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? { ...u, passwordHash: newHash, salt: newSalt }
            : u,
        ),
      );
      pushToast('Password changed.');
      return null;
    },
    [currentUser, pushToast],
  );

  const handleResetPassword = useCallback(
    async (
      email: string,
      resetToken: string,
      nextPassword: string,
    ): Promise<string | null> => {
      const cleanEmail = email.trim().toLowerCase();
      const targetUser = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!targetUser) {
        return 'No account found with that email address.';
      }
      if (nextPassword.length < 6) {
        return 'New password must be at least 6 characters.';
      }

      try {
        const res = await fetch('/api/auth/forgot-password/confirm-reset', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'ReachMint',
          },
          body: JSON.stringify({ email: cleanEmail, resetToken }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          resetAllowed?: boolean;
          error?: string;
        };
        if (!res.ok || !data.resetAllowed) {
          return data.error ?? 'Reset session expired. Please request a new OTP.';
        }
      } catch {
        return 'Could not reach the server to complete password reset. Please try again.';
      }

      const newSalt = generateSalt();
      const newHash = await hashPassword(nextPassword, newSalt);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? { ...u, passwordHash: newHash, salt: newSalt }
            : u,
        ),
      );
      pushToast('Password reset successfully. You can log in now.');
      return null;
    },
    [users, pushToast],
  );

  const handlePlaceOrder = useCallback(
    (payload: {
      serviceId: string;
      link: string;
      quantity: number;
      dripFeed: boolean;
      dripRuns: number;
      dripIntervalMin: number;
    }): string | null => {
      if (!currentUser) return null;
      const service = services.find((s) => s.id === payload.serviceId);
      if (!service) return null;

      const charge = calcCharge(payload.quantity, service.rate);
      if (charge > currentUser.balance) return null;

      const now = new Date().toISOString();
      const orderId = `ORD-${Math.floor(4830 + Math.random() * 4900)}`;
      const newOrder: SmmOrder = {
        id: orderId,
        userId: currentUser.id,
        userEmail: currentUser.email,
        serviceId: service.id,
        serviceName: service.name,
        platform: service.platform,
        link: payload.link,
        quantity: payload.quantity,
        rateAtOrder: service.rate,
        charge,
        dripFeed: payload.dripFeed,
        dripRuns: payload.dripRuns,
        dripIntervalMin: payload.dripIntervalMin,
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
      };

      const nextBalance = roundMoney(currentUser.balance - charge);
      const nextSpent = roundMoney(currentUser.totalSpent + charge);

      const orderTxn: WalletTransaction = {
        id: `TXN-${Date.now().toString().slice(-6)}`,
        userId: currentUser.id,
        type: 'order',
        amount: -charge,
        balanceAfter: nextBalance,
        note: `Order ${orderId} — ${service.name}`,
        createdAt: now,
      };

      setOrders((prev) => [newOrder, ...prev]);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? { ...u, balance: nextBalance, totalSpent: nextSpent }
            : u,
        ),
      );
      setTransactions((prev) => [orderTxn, ...prev]);
      pushToast(`Order ${orderId} placed (${formatCurrency(charge)})`);
      return orderId;
    },
    [currentUser, services, pushToast],
  );

  const handleSubmitDepositRequest = useCallback(
    (amount: number, utr: string) => {
      if (!currentUser) return;
      const cleanAmount = roundMoney(amount);
      const reqId = `DEP-${Math.floor(210 + Math.random() * 8900)}`;
      const req: DepositRequest = {
        id: reqId,
        userId: currentUser.id,
        userEmail: currentUser.email,
        userName: currentUser.name,
        amount: cleanAmount,
        utr,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      setDepositRequests((prev) => [req, ...prev]);
      pushToast(
        `UPI request ${reqId} submitted for ${formatCurrency(cleanAmount)}. Awaiting verification.`,
        'info',
      );
    },
    [currentUser, pushToast],
  );

  const handleSaveUpiSettings = useCallback(
    (next: UpiSettings): boolean => {
      if (!adminUnlocked) return false;
      const saved = saveUpiSettings(next);
      if (saved) {
        setUpiSettings(next);
        pushToast('UPI ID and QR code updated for all users.');
      }
      return saved;
    },
    [adminUnlocked, pushToast],
  );

  const handleReviewDeposit = useCallback(
    (depositId: string, decision: 'Approved' | 'Rejected') => {
      if (!adminUnlocked || !currentUser) return;
      const target = depositRequests.find((r) => r.id === depositId);
      if (!target || target.status !== 'Pending') return;
      const now = new Date().toISOString();

      setDepositRequests((prev) =>
        prev.map((r) =>
          r.id === depositId
            ? {
                ...r,
                status: decision,
                reviewedAt: now,
                reviewedBy: currentUser.email,
              }
            : r,
        ),
      );

      if (decision === 'Approved') {
        const customer = users.find((u) => u.id === target.userId);
        if (customer) {
          const nextBalance = roundMoney(customer.balance + target.amount);
          const txn: WalletTransaction = {
            id: `TXN-${Date.now().toString().slice(-6)}`,
            userId: customer.id,
            type: 'deposit',
            amount: target.amount,
            balanceAfter: nextBalance,
            note: `UPI deposit approved (UTR: ${target.utr})`,
            method: 'UPI',
            createdAt: now,
          };
          setUsers((prev) =>
            prev.map((u) =>
              u.id === customer.id ? { ...u, balance: nextBalance } : u,
            ),
          );
          setTransactions((prev) => [txn, ...prev]);
        }
        pushToast(
          `Approved ${target.id} — credited ${formatCurrency(target.amount)} to ${target.userName}.`,
        );
      } else {
        pushToast(`Rejected UPI request ${target.id}.`, 'info');
      }
    },
    [adminUnlocked, currentUser, depositRequests, users, pushToast],
  );

  const handleUpdateService = useCallback(
    (
      serviceId: string,
      updates: Partial<Pick<SmmService, 'rate' | 'baseCost' | 'active' | 'minQty' | 'maxQty'>>,
    ) => {
      if (!adminUnlocked || !currentUser) return;
      const target = services.find((s) => s.id === serviceId);
      if (!target) return;
      const now = new Date().toISOString();

      setServices((prev) =>
        prev.map((s) =>
          s.id === serviceId ? { ...s, ...updates, updatedAt: now } : s,
        ),
      );

      if (typeof updates.rate === 'number' && Math.abs(updates.rate - target.rate) > 0.001) {
        const audit: RateAuditEntry = {
          id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          serviceId: target.id,
          serviceName: target.name,
          oldRate: target.rate,
          newRate: updates.rate,
          changedBy: currentUser.email,
          createdAt: now,
        };
        setRateAudit((prev) => [audit, ...prev].slice(0, 60));
        pushToast(`Updated ${target.name} to ${formatRate(updates.rate)} / 1K`);
      } else if (typeof updates.active === 'boolean') {
        pushToast(
          `${target.name} ${updates.active ? 'activated' : 'paused'}`,
          'info',
        );
      } else if (typeof updates.baseCost === 'number') {
        pushToast(`Saved base cost for ${target.name}`);
      }
    },
    [adminUnlocked, currentUser, services, pushToast],
  );

  const handleBulkAdjustRates = useCallback(
    (serviceIds: string[], percentDelta: number) => {
      if (!adminUnlocked || !currentUser) return;
      const idSet = new Set(serviceIds);
      const factor = 1 + percentDelta / 100;
      const now = new Date().toISOString();
      const newAuditEntries: RateAuditEntry[] = [];

      setServices((prev) =>
        prev.map((s) => {
          if (!idSet.has(s.id)) return s;
          const nextRate = roundRate(Math.max(1, s.rate * factor));
          if (Math.abs(nextRate - s.rate) > 0.001) {
            newAuditEntries.push({
              id: `AUD-${Date.now()}-${s.code}`,
              serviceId: s.id,
              serviceName: s.name,
              oldRate: s.rate,
              newRate: nextRate,
              changedBy: currentUser.email,
              createdAt: now,
            });
          }
          return { ...s, rate: nextRate, updatedAt: now };
        }),
      );

      if (newAuditEntries.length > 0) {
        setRateAudit((prev) => [...newAuditEntries, ...prev].slice(0, 60));
      }
      pushToast(
        `Applied ${percentDelta > 0 ? `+${percentDelta}%` : `${percentDelta}%`} to ${serviceIds.length} services`,
      );
    },
    [adminUnlocked, currentUser, pushToast],
  );

  const handleAddService = useCallback(
    (data: Omit<SmmService, 'id' | 'code' | 'updatedAt'>) => {
      if (!adminUnlocked) return;
      const maxCode = services.reduce((max, s) => Math.max(max, s.code), 700);
      const newService: SmmService = {
        ...data,
        id: `srv_${Date.now()}`,
        code: maxCode + 1,
        updatedAt: new Date().toISOString(),
      };
      setServices((prev) => [newService, ...prev]);
      pushToast(`Published "${newService.name}" at ${formatRate(newService.rate)} / 1K`);
    },
    [adminUnlocked, services, pushToast],
  );

  const handleRevertRate = useCallback(
    (entry: RateAuditEntry) => {
      handleUpdateService(entry.serviceId, { rate: entry.oldRate });
    },
    [handleUpdateService],
  );

  const handleResetDefaultRates = useCallback(() => {
    if (!adminUnlocked) return;
    const now = new Date().toISOString();
    setServices(INITIAL_SERVICES.map((s) => ({ ...s, updatedAt: now })));
    pushToast('Restored default ₹ service catalog and rates.', 'info');
  }, [adminUnlocked, pushToast]);

  const handleUpdateOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus) => {
      if (!adminUnlocked) return;
      const targetOrder = orders.find((o) => o.id === orderId);
      if (!targetOrder || targetOrder.status === nextStatus) return;
      const now = new Date().toISOString();

      const shouldRefund =
        targetOrder.status !== 'Canceled' && nextStatus === 'Canceled';

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: nextStatus, updatedAt: now } : o,
        ),
      );

      if (shouldRefund) {
        const customer = users.find((u) => u.id === targetOrder.userId);
        if (customer) {
          const nextBalance = roundMoney(customer.balance + targetOrder.charge);
          const nextSpent = roundMoney(
            Math.max(0, customer.totalSpent - targetOrder.charge),
          );
          const refundTxn: WalletTransaction = {
            id: `TXN-${Date.now().toString().slice(-6)}`,
            userId: customer.id,
            type: 'refund',
            amount: targetOrder.charge,
            balanceAfter: nextBalance,
            note: `Refund for canceled order ${targetOrder.id}`,
            createdAt: now,
          };
          setUsers((prev) =>
            prev.map((u) =>
              u.id === customer.id
                ? { ...u, balance: nextBalance, totalSpent: nextSpent }
                : u,
            ),
          );
          setTransactions((prev) => [refundTxn, ...prev]);
        }
        pushToast(`Order ${orderId} canceled and refunded ${formatCurrency(targetOrder.charge)}`);
      } else {
        pushToast(`Order ${orderId} marked ${nextStatus}`, 'info');
      }
    },
    [adminUnlocked, orders, users, pushToast],
  );

  const handleAdjustUserBalance = useCallback(
    (userId: string, delta: number, note: string) => {
      if (!adminUnlocked) return;
      const target = users.find((u) => u.id === userId);
      if (!target) return;
      const cleanDelta = roundMoney(delta);
      const nextBalance = roundMoney(Math.max(0, target.balance + cleanDelta));
      const actualDelta = roundMoney(nextBalance - target.balance);
      const now = new Date().toISOString();

      const txn: WalletTransaction = {
        id: `TXN-${Date.now().toString().slice(-6)}`,
        userId,
        type: 'admin_adjust',
        amount: actualDelta,
        balanceAfter: nextBalance,
        note,
        method: 'Admin',
        createdAt: now,
      };

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, balance: nextBalance } : u)),
      );
      setTransactions((prev) => [txn, ...prev]);
      pushToast(`Adjusted ${target.email} wallet to ${formatCurrency(nextBalance)}`);
    },
    [adminUnlocked, users, pushToast],
  );

  const handleChangeUserRole = useCallback(
    (userId: string, role: UserRole) => {
      if (!adminUnlocked) return;
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role } : u)),
      );
      pushToast(`Updated account role to ${role === 'admin' ? 'Admin' : 'Member'}`, 'info');
    },
    [adminUnlocked, pushToast],
  );

  const handleCreateTicket = useCallback(
    (payload: {
      subject: string;
      category: TicketCategory;
      orderRef?: string;
      message: string;
    }): string | null => {
      if (!currentUser) return null;
      const now = new Date().toISOString();
      const ticketId = `TKT-${Math.floor(1000 + Math.random() * 8999)}`;
      const initialMsg: TicketMessage = {
        id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        senderRole: 'user',
        senderName: currentUser.name,
        text: payload.message,
        createdAt: now,
      };
      const ticket: SupportTicket = {
        id: ticketId,
        userId: currentUser.id,
        userEmail: currentUser.email,
        userName: currentUser.name,
        subject: payload.subject,
        category: payload.category,
        orderRef: payload.orderRef,
        status: 'Open',
        messages: [initialMsg],
        createdAt: now,
        updatedAt: now,
      };
      setTickets((prev) => [ticket, ...prev]);
      pushToast(`Support ticket ${ticketId} submitted.`);
      return ticketId;
    },
    [currentUser, pushToast],
  );

  const handleReplyTicket = useCallback(
    (ticketId: string, text: string, senderRole: 'user' | 'admin') => {
      if (!currentUser) return;
      if (senderRole === 'admin' && !adminUnlocked) return;
      const now = new Date().toISOString();
      const msg: TicketMessage = {
        id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        senderRole,
        senderName: senderRole === 'admin' ? 'Admin' : currentUser.name,
        text,
        createdAt: now,
      };
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                status: senderRole === 'admin' ? 'Answered' : 'Open',
                messages: [...t.messages, msg],
                updatedAt: now,
              }
            : t,
        ),
      );
      pushToast(
        senderRole === 'admin'
          ? `Reply sent on ${ticketId} (marked Answered).`
          : `Reply sent on ${ticketId}.`,
        senderRole === 'admin' ? 'success' : 'info',
      );
    },
    [currentUser, adminUnlocked, pushToast],
  );

  const handleUpdateTicketStatus = useCallback(
    (ticketId: string, status: TicketStatus) => {
      if (!adminUnlocked) return;
      const now = new Date().toISOString();
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId ? { ...t, status, updatedAt: now } : t,
        ),
      );
      pushToast(`Ticket ${ticketId} marked ${status}.`, 'info');
    },
    [adminUnlocked, pushToast],
  );

  const handleRegenerateApiKey = useCallback(() => {
    if (!currentUser) return;
    const nextKey = generateApiKey();
    setApiKeys((prev) => ({ ...prev, [currentUser.id]: nextKey }));
    pushToast('New API key generated for your account.', 'info');
  }, [currentUser, pushToast]);

  const handlePlaceMassOrders = useCallback(
    (items: MassOrderItem[]): { created: number; totalCharge: number } => {
      if (!currentUser || items.length === 0) return { created: 0, totalCharge: 0 };

      let runningBalance = currentUser.balance;
      let runningSpent = currentUser.totalSpent;
      let totalCharge = 0;
      const now = new Date().toISOString();
      const newOrders: SmmOrder[] = [];
      const newTxns: WalletTransaction[] = [];

      for (const item of items) {
        const service = services.find((s) => s.id === item.serviceId && s.active);
        if (!service) continue;
        const charge = calcCharge(item.quantity, service.rate);
        if (charge > runningBalance) continue;

        const orderId = `ORD-${Math.floor(4830 + Math.random() * 4900)}-${newOrders.length + 1}`;
        runningBalance = roundMoney(runningBalance - charge);
        runningSpent = roundMoney(runningSpent + charge);
        totalCharge = roundMoney(totalCharge + charge);

        newOrders.push({
          id: orderId,
          userId: currentUser.id,
          userEmail: currentUser.email,
          serviceId: service.id,
          serviceName: service.name,
          platform: service.platform,
          link: item.link,
          quantity: item.quantity,
          rateAtOrder: service.rate,
          charge,
          dripFeed: false,
          dripRuns: 1,
          dripIntervalMin: 0,
          status: 'Pending',
          createdAt: now,
          updatedAt: now,
        });

        newTxns.push({
          id: `TXN-${Date.now().toString().slice(-6)}-${newOrders.length}`,
          userId: currentUser.id,
          type: 'order',
          amount: -charge,
          balanceAfter: runningBalance,
          note: `Mass Order ${orderId} — ${service.name}`,
          createdAt: now,
        });
      }

      if (newOrders.length > 0) {
        setOrders((prev) => [...newOrders, ...prev]);
        setTransactions((prev) => [...newTxns, ...prev]);
        setUsers((prev) =>
          prev.map((u) =>
            u.id === currentUser.id
              ? { ...u, balance: runningBalance, totalSpent: runningSpent }
              : u,
          ),
        );
        pushToast(
          `Placed ${newOrders.length} mass orders (${formatCurrency(totalCharge)})`,
        );
      }
      return { created: newOrders.length, totalCharge };
    },
    [currentUser, services, pushToast],
  );

  const handleRequestRefill = useCallback(
    (orderId: string, note?: string): string | null => {
      if (!currentUser) return 'Please sign in first.';
      const cleanId = orderId.trim().toLowerCase();
      const order = orders.find(
        (o) => o.userId === currentUser.id && o.id.toLowerCase() === cleanId,
      );
      if (!order) {
        return `Order "${orderId}" was not found in your account.`;
      }
      if (order.status !== 'Completed') {
        return `Only Completed orders can be refilled. Current status: ${order.status}.`;
      }
      const duplicate = refills.find(
        (r) =>
          r.userId === currentUser.id &&
          r.orderId.toLowerCase() === cleanId &&
          (r.status === 'Pending' || r.status === 'In Progress'),
      );
      if (duplicate) {
        return `A refill request (${duplicate.id}) is already active for ${order.id}.`;
      }

      const now = new Date().toISOString();
      const refillId = `RFL-${Math.floor(1000 + Math.random() * 8999)}`;
      const req: RefillRequest = {
        id: refillId,
        userId: currentUser.id,
        orderId: order.id,
        serviceName: order.serviceName,
        link: order.link,
        status: 'Pending',
        note,
        createdAt: now,
        updatedAt: now,
      };
      setRefills((prev) => [req, ...prev]);
      pushToast(`Refill request ${refillId} submitted for ${order.id}.`, 'info');
      return null;
    },
    [currentUser, orders, refills, pushToast],
  );

  const handleRequestAffiliatePayout = useCallback(
    (amount: number, method: 'wallet' | 'upi', upiId?: string): string | null => {
      if (!currentUser) return 'Please sign in first.';
      const payout: AffiliatePayoutRequest = {
        id: `AFF-${Math.floor(1000 + Math.random() * 8999)}`,
        userId: currentUser.id,
        amount: roundMoney(amount),
        method,
        upiId,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      setAffiliatePayouts((prev) => [payout, ...prev]);
      pushToast(`Affiliate payout request ${payout.id} submitted.`, 'info');
      return null;
    },
    [currentUser, pushToast],
  );

  const handleOrderChildPanel = useCallback(
    (payload: {
      domain: string;
      adminUsername: string;
      monthlyPrice: number;
    }): string | null => {
      if (!currentUser) return 'Please sign in first.';
      if (currentUser.balance < payload.monthlyPrice) {
        return 'Insufficient INR balance. Add funds via UPI first.';
      }
      const now = new Date().toISOString();
      const panelId = `CP-${Math.floor(100 + Math.random() * 8999)}`;
      const nextBalance = roundMoney(currentUser.balance - payload.monthlyPrice);
      const nextSpent = roundMoney(currentUser.totalSpent + payload.monthlyPrice);

      const newPanel: ChildPanelOrder = {
        id: panelId,
        userId: currentUser.id,
        domain: payload.domain,
        adminUsername: payload.adminUsername,
        currency: 'INR',
        monthlyPrice: payload.monthlyPrice,
        status: 'Pending Setup',
        createdAt: now,
      };
      const txn: WalletTransaction = {
        id: `TXN-${Date.now().toString().slice(-6)}`,
        userId: currentUser.id,
        type: 'order',
        amount: -payload.monthlyPrice,
        balanceAfter: nextBalance,
        note: `Child Panel ${panelId} — ${payload.domain}`,
        createdAt: now,
      };

      setChildPanels((prev) => [newPanel, ...prev]);
      setTransactions((prev) => [txn, ...prev]);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? { ...u, balance: nextBalance, totalSpent: nextSpent }
            : u,
        ),
      );
      pushToast(`Child Panel order ${panelId} placed for ${payload.domain}.`);
      return null;
    },
    [currentUser, pushToast],
  );

  const handleSelectServiceForOrder = useCallback((serviceId: string) => {
    setPreselectedServiceId(serviceId);
    setActiveView('new_order');
  }, []);

  if (!hydrated) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: 'var(--app-bg)', color: 'var(--app-text-muted)' }}
      >
        <div className="text-sm">Loading ReachMint…</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthScreen
          onLogin={handleLogin}
          onSignup={handleSignup}
          onGoogleAuth={handleGoogleAuth}
          onResetPassword={handleResetPassword}
          existingUsers={users}
          services={services}
        />
        <AdminUnlockModal
          open={adminModalOpen}
          onClose={() => setAdminModalOpen(false)}
          onVerify={handleVerifyAdminPasscode}
        />
        <WhatsAppButton />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const meta = VIEW_META[activeView];

  return (
    <div
      className="min-h-screen flex"
      style={{ background: 'var(--app-bg)', color: 'var(--app-text)' }}
    >
      <Sidebar
        user={currentUser}
        activeView={activeView}
        adminUnlocked={adminUnlocked}
        onSelectView={setActiveView}
        onLockAdmin={handleLockAdmin}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userTicketsCount={userTicketsCount}
        openAdminTicketsCount={openAdminTicketsCount}
        pendingOrdersCount={pendingOrdersCount}
        pendingDepositsCount={pendingDepositsCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Top Bar */}
        <header
          className="sticky top-0 z-30 h-14 sm:h-16 backdrop-blur-md border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--app-header-bg)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-9 w-9 flex items-center justify-center rounded-md border shrink-0"
              style={{ borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0 whitespace-nowrap">
              <span
                className="hidden sm:inline text-sm font-medium"
                style={{ color: 'var(--app-accent-text)' }}
              >
                {meta.section}
              </span>
              <span className="hidden sm:inline rm-muted" aria-hidden="true">
                /
              </span>
              <h1 className="text-base sm:text-lg font-semibold truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('add_funds')}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs border rounded-lg transition-colors whitespace-nowrap"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
                color: 'var(--app-text)',
              }}
            >
              <span className="hidden sm:inline rm-muted">Wallet</span>
              <span
                className="font-mono font-bold tabular-nums"
                style={{ color: 'var(--app-highlight)' }}
              >
                {formatCurrency(currentUser.balance)}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveView(activeView === 'new_order' ? 'add_funds' : 'new_order')
              }
              className="h-9 px-3.5 text-xs font-semibold rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              style={{
                background: 'var(--app-cta-bg)',
                color: 'var(--app-cta-text)',
              }}
            >
              {activeView === 'new_order' ? 'UPI Deposit' : 'New Order'}
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeView === 'new_order' && (
            <NewOrderView
              user={currentUser}
              services={services}
              orders={orders}
              preselectedServiceId={preselectedServiceId}
              onClearPreselect={() => setPreselectedServiceId(null)}
              onPlaceOrder={handlePlaceOrder}
              onGoToAddFunds={() => setActiveView('add_funds')}
              onGoToOrders={() => setActiveView('orders')}
              onGoToServices={() => setActiveView('services')}
              onGoToTickets={() => setActiveView('tickets')}
            />
          )}

          {activeView === 'mass_order' && (
            <MassOrderView
              user={currentUser}
              services={services}
              onPlaceMassOrders={handlePlaceMassOrders}
              onGoToAddFunds={() => setActiveView('add_funds')}
              onGoToOrders={() => setActiveView('orders')}
            />
          )}

          {activeView === 'services' && (
            <ServicesView
              services={services}
              onOrderService={handleSelectServiceForOrder}
            />
          )}

          {activeView === 'orders' && (
            <OrdersView
              orders={orders}
              userId={currentUser.id}
              onReorder={handleSelectServiceForOrder}
              onGoToNewOrder={() => setActiveView('new_order')}
            />
          )}

          {activeView === 'add_funds' && (
            <AddFundsView
              user={currentUser}
              upiSettings={upiSettings}
              depositRequests={depositRequests}
              transactions={transactions}
              onSubmitDepositRequest={handleSubmitDepositRequest}
            />
          )}

          {activeView === 'tickets' && (
            <TicketsView
              user={currentUser}
              tickets={tickets}
              onCreateTicket={handleCreateTicket}
              onReplyTicket={(ticketId, text) =>
                handleReplyTicket(ticketId, text, 'user')
              }
            />
          )}

          {activeView === 'api' && (
            <ApiDocsView
              user={currentUser}
              apiKey={apiKeys[currentUser.id] ?? 'rm_generating_key'}
              onRegenerateKey={handleRegenerateApiKey}
              services={services}
              orders={orders}
              refills={refills}
            />
          )}

          {activeView === 'refill' && (
            <RefillView
              user={currentUser}
              orders={orders}
              refills={refills}
              onRequestRefill={handleRequestRefill}
            />
          )}

          {activeView === 'transactions' && (
            <TransactionsView
              user={currentUser}
              transactions={transactions}
              depositRequests={depositRequests}
              onGoToAddFunds={() => setActiveView('add_funds')}
            />
          )}

          {activeView === 'affiliates' && (
            <AffiliatesView
              user={currentUser}
              payouts={affiliatePayouts}
              onRequestPayout={handleRequestAffiliatePayout}
            />
          )}

          {activeView === 'child_panels' && (
            <ChildPanelsView
              user={currentUser}
              childPanels={childPanels}
              onOrderChildPanel={handleOrderChildPanel}
              onGoToAddFunds={() => setActiveView('add_funds')}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              user={currentUser}
              apiKey={apiKeys[currentUser.id] ?? 'rm_generating_key'}
              userTicketsCount={userTicketsCount}
              onUpdateProfile={handleUpdateProfile}
              onUpdateSettings={handleUpdateSettings}
              onRegenerateApiKey={handleRegenerateApiKey}
              onChangeEmail={handleChangeEmail}
              onChangePassword={handleChangePassword}
              onOpenTickets={() => setActiveView('tickets')}
              onSignOut={handleSignOut}
            />
          )}

          {activeView === 'admin_dashboard' && adminUnlocked && (
            <DashboardView
              user={{ ...currentUser, role: 'admin' }}
              services={services}
              orders={orders}
              pendingDepositsCount={pendingDepositsCount}
              onNavigate={setActiveView}
              onOrderService={handleSelectServiceForOrder}
            />
          )}

          {activeView === 'admin_rates' && adminUnlocked && (
            <AdminRatesView
              services={services}
              orders={orders}
              rateAudit={rateAudit}
              onUpdateService={handleUpdateService}
              onBulkAdjustRates={handleBulkAdjustRates}
              onAddService={handleAddService}
              onRevertRate={handleRevertRate}
              onResetDefaultRates={handleResetDefaultRates}
            />
          )}

          {activeView === 'admin_upi' && adminUnlocked && (
            <AdminUpiView
              upiSettings={upiSettings}
              depositRequests={depositRequests}
              onSaveUpiSettings={handleSaveUpiSettings}
              onReviewDeposit={handleReviewDeposit}
            />
          )}

          {activeView === 'admin_orders' && adminUnlocked && (
            <AdminOrdersView
              orders={orders}
              onUpdateStatus={handleUpdateOrderStatus}
            />
          )}

          {activeView === 'admin_tickets' && adminUnlocked && (
            <AdminTicketsView
              tickets={tickets}
              onReplyTicket={(ticketId, text) =>
                handleReplyTicket(ticketId, text, 'admin')
              }
              onUpdateStatus={handleUpdateTicketStatus}
            />
          )}

          {activeView === 'admin_users' && adminUnlocked && (
            <AdminUsersView
              users={users}
              currentUserId={currentUser.id}
              onAdjustBalance={handleAdjustUserBalance}
              onChangeRole={handleChangeUserRole}
            />
          )}

          {activeView === 'admin_theme' && adminUnlocked && (
            <AdminThemeView theme={theme} onChangeTheme={(next) => void handleChangeTheme(next)} />
          )}
        </main>

        {/* Clean Branded Panel Footer */}
        <footer
          className="border-t rm-divider px-4 sm:px-6 lg:px-8 py-6 mt-auto"
          style={{ backgroundColor: 'var(--app-header-bg)' }}
        >
          <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs rm-muted">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span
                  className="font-bold text-sm"
                  style={{ color: 'var(--app-highlight)' }}
                >
                  ReachMint
                </span>
                <span>·</span>
                <span>#1 Direct Indian SMM Provider</span>
              </div>
              <p>
                Accepted UPI apps: PhonePe · Google Pay · Paytm · BHIM · All billing strictly in INR (₹)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveView('new_order')}
                className="hover:underline"
              >
                New Order
              </button>
              <button
                type="button"
                onClick={() => setActiveView('services')}
                className="hover:underline"
              >
                Services
              </button>
              <button
                type="button"
                onClick={() => setActiveView('add_funds')}
                className="hover:underline"
              >
                UPI Deposit
              </button>
              <button
                type="button"
                onClick={() => setActiveView('api')}
                className="hover:underline"
              >
                API Docs
              </button>
              <button
                type="button"
                onClick={() => setActiveView('tickets')}
                className="hover:underline"
              >
                Support Tickets
              </button>
              <a
                href="https://wa.me/919876872799?text=Hi%2C%20I%20need%20help%20with%20my%20ReachMint%20account."
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold hover:underline"
                style={{ color: 'var(--app-accent-text)' }}
              >
                WhatsApp: +91 98768 72799
              </a>
            </div>
          </div>
        </footer>
      </div>

      <AdminUnlockModal
        open={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        onVerify={handleVerifyAdminPasscode}
      />

      <WhatsAppButton />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
