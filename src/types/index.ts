export type NavTab =
  | 'overview'
  | 'members'
  | 'subscriptions'
  | 'registration'
  | 'admin';

export interface Member {
  id: number;
  fullName: string;
  designation: string;
  memberType: 'executive' | 'general';
  phone: string;
  email: string | null;
  avatarUrl: string | null;
  district: string | null;
  joinedYear: string;
  sortOrder: number;
  createdAt: string;
}

export interface Expense {
  id: number;
  title: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  recordedBy: string;
  createdAt: string;
}

export interface ExtraFund {
  id: number;
  title: string;
  source: string;
  amount: number;
  receivedDate: string;
  notes: string | null;
  recordedBy: string;
  createdAt: string;
}

export interface Payment {
  id: number;
  memberName: string;
  memberPhone: string;
  gateway: 'bKash' | 'Nagad' | 'Rocket';
  amount: number;
  trxId: string;
  subscriptionMonth: string;
  status: 'pending' | 'approved' | 'rejected';
  verifiedBy: string | null;
  notes: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface NationalRegistration {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  district: string;
  upazila: string | null;
  nidLast4: string | null;
  occupation: string | null;
  motivation: string | null;
  status: 'pending' | 'reviewed' | 'archived';
  createdAt: string;
}

export interface FundSummary {
  totalFund: number;
  approvedSubscriptions: number;
  extraFundsTotal: number;
  totalExpenses: number;
  monthlyExpenses: number;
  activeMonth: string;
  activeMembersCount: number;
  pendingPaymentsCount: number;
}

export interface OverviewData {
  summary: FundSummary;
  members: Member[];
  expenses: Expense[];
  extraFunds: ExtraFund[];
  payments: Payment[];
}

export interface AdminUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'super_admin' | 'admin';
  isActive: boolean;
  createdAt: string;
}

export interface AdminSession {
  id: number;
  sessionToken: string;
  userUid: string;
  email: string;
  ipAddress: string;
  userAgent: string | null;
  isActive: boolean;
  loggedInAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

export interface AdminLoginLog {
  id: number;
  email: string;
  ipAddress: string;
  userAgent: string | null;
  outcome: string;
  reason: string | null;
  createdAt: string;
}

export interface SystemSettings {
  id: number;
  maxActiveAdmins: number;
  updatedBy: string | null;
  updatedAt: string;
}

export interface AdminDashboardData {
  nationalRegistrations: NationalRegistration[];
  payments: Payment[];
  adminUsers: AdminUser[];
  activeSessions: AdminSession[];
  loginLogs: AdminLoginLog[];
  settings: SystemSettings;
}
