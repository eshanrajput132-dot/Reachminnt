import type {
  AffiliatePayoutRequest,
  ChildPanelOrder,
  DepositRequest,
  RateAuditEntry,
  RefillRequest,
  SmmOrder,
  SmmService,
  SupportTicket,
  ThemeId,
  UpiSettings,
  UserAccount,
  WalletTransaction,
} from '../types/smm';
import {
  DEFAULT_UPI_SETTINGS,
  INITIAL_DEPOSIT_REQUESTS,
  INITIAL_ORDERS,
  INITIAL_RATE_AUDIT,
  INITIAL_SERVICES,
  INITIAL_TICKETS,
  INITIAL_TRANSACTIONS,
  createInitialUsers,
} from '../data/seed';

const KEYS = {
  users: 'reachmint_users_v4',
  services: 'reachmint_services_v4',
  orders: 'reachmint_orders_v4',
  txns: 'reachmint_txns_v4',
  audit: 'reachmint_rate_audit_v4',
  upi: 'reachmint_upi_settings_v4',
  deposits: 'reachmint_deposits_v4',
  tickets: 'reachmint_tickets_v4',
  refills: 'reachmint_refills_v4',
  childPanels: 'reachmint_child_panels_v4',
  affiliatePayouts: 'reachmint_affiliate_payouts_v4',
  apiKeys: 'reachmint_api_keys_v4',
  session: 'reachmint_session_v4',
  theme: 'reachmint_theme_v4',
  adminUnlocked: 'reachmint_admin_unlocked_v4',
};

function safeRead<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWrite<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export async function loadUsers(): Promise<UserAccount[]> {
  const existing = safeRead<UserAccount[]>(KEYS.users);
  if (existing && Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  const seeded = await createInitialUsers();
  safeWrite(KEYS.users, seeded);
  return seeded;
}

export function saveUsers(users: UserAccount[]): void {
  safeWrite(KEYS.users, users);
}

export function loadServices(): SmmService[] {
  const existing = safeRead<SmmService[]>(KEYS.services);
  if (existing && Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  safeWrite(KEYS.services, INITIAL_SERVICES);
  return INITIAL_SERVICES;
}

export function saveServices(services: SmmService[]): void {
  safeWrite(KEYS.services, services);
}

export function loadOrders(): SmmOrder[] {
  const existing = safeRead<SmmOrder[]>(KEYS.orders);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  safeWrite(KEYS.orders, INITIAL_ORDERS);
  return INITIAL_ORDERS;
}

export function saveOrders(orders: SmmOrder[]): void {
  safeWrite(KEYS.orders, orders);
}

export function loadTransactions(): WalletTransaction[] {
  const existing = safeRead<WalletTransaction[]>(KEYS.txns);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  safeWrite(KEYS.txns, INITIAL_TRANSACTIONS);
  return INITIAL_TRANSACTIONS;
}

export function saveTransactions(txns: WalletTransaction[]): void {
  safeWrite(KEYS.txns, txns);
}

export function loadRateAudit(): RateAuditEntry[] {
  const existing = safeRead<RateAuditEntry[]>(KEYS.audit);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  safeWrite(KEYS.audit, INITIAL_RATE_AUDIT);
  return INITIAL_RATE_AUDIT;
}

export function saveRateAudit(entries: RateAuditEntry[]): void {
  safeWrite(KEYS.audit, entries);
}

export function loadUpiSettings(): UpiSettings {
  const existing = safeRead<UpiSettings>(KEYS.upi);
  if (existing && typeof existing.upiId === 'string') {
    return existing;
  }
  safeWrite(KEYS.upi, DEFAULT_UPI_SETTINGS);
  return DEFAULT_UPI_SETTINGS;
}

export function saveUpiSettings(settings: UpiSettings): boolean {
  return safeWrite(KEYS.upi, settings);
}

export function loadDepositRequests(): DepositRequest[] {
  const existing = safeRead<DepositRequest[]>(KEYS.deposits);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  safeWrite(KEYS.deposits, INITIAL_DEPOSIT_REQUESTS);
  return INITIAL_DEPOSIT_REQUESTS;
}

export function saveDepositRequests(requests: DepositRequest[]): void {
  safeWrite(KEYS.deposits, requests);
}

export function loadTickets(): SupportTicket[] {
  const existing = safeRead<SupportTicket[]>(KEYS.tickets);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  safeWrite(KEYS.tickets, INITIAL_TICKETS);
  return INITIAL_TICKETS;
}

export function saveTickets(tickets: SupportTicket[]): void {
  safeWrite(KEYS.tickets, tickets);
}

export function loadRefills(): RefillRequest[] {
  const existing = safeRead<RefillRequest[]>(KEYS.refills);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  return [];
}

export function saveRefills(refills: RefillRequest[]): void {
  safeWrite(KEYS.refills, refills);
}

export function loadChildPanels(): ChildPanelOrder[] {
  const existing = safeRead<ChildPanelOrder[]>(KEYS.childPanels);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  return [];
}

export function saveChildPanels(panels: ChildPanelOrder[]): void {
  safeWrite(KEYS.childPanels, panels);
}

export function loadAffiliatePayouts(): AffiliatePayoutRequest[] {
  const existing = safeRead<AffiliatePayoutRequest[]>(KEYS.affiliatePayouts);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  return [];
}

export function saveAffiliatePayouts(payouts: AffiliatePayoutRequest[]): void {
  safeWrite(KEYS.affiliatePayouts, payouts);
}

export function generateApiKey(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return `rm_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function loadApiKeys(): Record<string, string> {
  const existing = safeRead<Record<string, string>>(KEYS.apiKeys);
  if (existing && typeof existing === 'object') {
    return existing;
  }
  return {};
}

export function saveApiKeys(keys: Record<string, string>): void {
  safeWrite(KEYS.apiKeys, keys);
}

export function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(KEYS.session);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(KEYS.session, userId);
    } else {
      localStorage.removeItem(KEYS.session);
    }
  } catch {
    // Ignore storage errors
  }
}

const VALID_THEMES: ReadonlyArray<ThemeId> = [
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

export function loadTheme(): ThemeId {
  try {
    const val = localStorage.getItem(KEYS.theme) as ThemeId | null;
    if (val && VALID_THEMES.includes(val)) {
      return val;
    }
  } catch {
    // Ignore
  }
  return 'emerald';
}

export function saveTheme(theme: ThemeId): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // Ignore
  }
}

export function loadAdminUnlocked(): boolean {
  try {
    return localStorage.getItem(KEYS.adminUnlocked) === 'true';
  } catch {
    return false;
  }
}

export function saveAdminUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      localStorage.setItem(KEYS.adminUnlocked, 'true');
    } else {
      localStorage.removeItem(KEYS.adminUnlocked);
    }
  } catch {
    // Ignore
  }
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundRate(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(value: number, decimals = 2): string {
  const abs = Math.abs(value).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return value < 0 ? `-₹${abs}` : `₹${abs}`;
}

export function formatRate(value: number): string {
  const hasDecimals = Math.abs(value - Math.round(value)) > 0.001;
  return formatCurrency(value, hasDecimals ? 2 : 0);
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-IN');
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function calcCharge(quantity: number, ratePer1k: number): number {
  if (quantity <= 0 || ratePer1k <= 0) return 0;
  return roundMoney((quantity / 1000) * ratePer1k);
}

export function calcMarginPercent(rate: number, baseCost: number): number {
  if (rate <= 0) return 0;
  return ((rate - baseCost) / rate) * 100;
}
