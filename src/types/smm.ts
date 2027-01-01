export type Platform =
  | 'Instagram'
  | 'YouTube'
  | 'TikTok'
  | 'X / Twitter'
  | 'Telegram'
  | 'Spotify';

export type UserRole = 'admin' | 'user';

export type AuthProvider = 'email' | 'google';

export type ThemeId =
  | 'emerald'
  | 'sunset'
  | 'light'
  | 'ocean'
  | 'midnight'
  | 'cyber'
  | 'crimson'
  | 'lavender'
  | 'sand';

export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'In Progress'
  | 'Completed'
  | 'Canceled';

export type DepositStatus = 'Pending' | 'Approved' | 'Rejected';

export type TicketStatus = 'Open' | 'Answered' | 'Closed';

export type TicketCategory =
  | 'Order Issue'
  | 'UPI Deposit'
  | 'Refill / Drop'
  | 'Account'
  | 'Other';

export type RefillStatus = 'Pending' | 'In Progress' | 'Completed' | 'Rejected';

export type ChildPanelStatus = 'Pending Setup' | 'Active' | 'Canceled';

export type AppView =
  | 'new_order'
  | 'mass_order'
  | 'services'
  | 'orders'
  | 'add_funds'
  | 'tickets'
  | 'api'
  | 'refill'
  | 'transactions'
  | 'affiliates'
  | 'child_panels'
  | 'settings'
  | 'admin_dashboard'
  | 'admin_rates'
  | 'admin_orders'
  | 'admin_upi'
  | 'admin_tickets'
  | 'admin_users'
  | 'admin_theme';

export interface UserAccount {
  id: string;
  name: string;
  username?: string;
  email: string;
  passwordHash?: string;
  salt?: string;
  provider: AuthProvider;
  role: UserRole;
  balance: number;
  totalSpent: number;
  timezone?: string;
  twoFactorEnabled?: boolean;
  whatsappNumber?: string;
  createdAt: string;
}

export interface SmmService {
  id: string;
  code: number;
  platform: Platform;
  category: string;
  name: string;
  description: string;
  baseCost: number;
  rate: number;
  minQty: number;
  maxQty: number;
  avgTime: string;
  refill: string;
  active: boolean;
  updatedAt: string;
}

export interface SmmOrder {
  id: string;
  userId: string;
  userEmail: string;
  serviceId: string;
  serviceName: string;
  platform: Platform;
  link: string;
  quantity: number;
  rateAtOrder: number;
  charge: number;
  dripFeed: boolean;
  dripRuns: number;
  dripIntervalMin: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'deposit' | 'order' | 'refund' | 'admin_adjust';
  amount: number;
  balanceAfter: number;
  note: string;
  method?: string;
  createdAt: string;
}

export interface RateAuditEntry {
  id: string;
  serviceId: string;
  serviceName: string;
  oldRate: number;
  newRate: number;
  changedBy: string;
  createdAt: string;
}

export interface UpiSettings {
  upiId: string;
  payeeName: string;
  qrImageDataUrl: string | null;
  minDeposit: number;
  instructions: string;
  updatedAt: string;
}

export interface DepositRequest {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  amount: number;
  utr: string;
  status: DepositStatus;
  note?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface TicketMessage {
  id: string;
  senderRole: 'user' | 'admin';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  subject: string;
  category: TicketCategory;
  orderRef?: string;
  status: TicketStatus;
  messages: TicketMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface RefillRequest {
  id: string;
  userId: string;
  orderId: string;
  serviceName: string;
  link: string;
  status: RefillStatus;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChildPanelOrder {
  id: string;
  userId: string;
  domain: string;
  adminUsername: string;
  currency: 'INR';
  monthlyPrice: number;
  status: ChildPanelStatus;
  createdAt: string;
}

export interface AffiliatePayoutRequest {
  id: string;
  userId: string;
  amount: number;
  method: 'wallet' | 'upi';
  upiId?: string;
  status: DepositStatus;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}
