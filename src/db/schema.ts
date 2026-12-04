import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// Authorized admin accounts synced with Firebase Auth
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('admin'), // 'super_admin' | 'admin'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Main Member Directory (Executive & General Members)
// Strictly isolated from national_registrations
export const members = pgTable('members', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  designation: text('designation').notNull(),
  memberType: text('member_type').notNull().default('general'), // 'executive' | 'general'
  phone: text('phone').notNull(),
  email: text('email'),
  avatarUrl: text('avatar_url'),
  district: text('district'),
  joinedYear: text('joined_year').notNull(),
  sortOrder: integer('sort_order').notNull().default(100),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Independent National Registration Section
// Strict Rule: Completely separate from the main members table
export const nationalRegistrations = pgTable('national_registrations', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  district: text('district').notNull(),
  upazila: text('upazila'),
  nidLast4: text('nid_last4'),
  occupation: text('occupation'),
  motivation: text('motivation'),
  status: text('status').notNull().default('pending'), // 'pending' | 'reviewed' | 'archived'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Monthly Subscription Payments (bKash, Nagad, Rocket) with Auto-Verify support
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  memberName: text('member_name').notNull(),
  memberPhone: text('member_phone').notNull(),
  gateway: text('gateway').notNull(), // 'bKash' | 'Nagad' | 'Rocket'
  amount: integer('amount').notNull(),
  trxId: text('trx_id').notNull().unique(), // Unique Transaction ID validation
  subscriptionMonth: text('subscription_month').notNull(), // YYYY-MM
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  verifiedBy: text('verified_by'),
  notes: text('notes'),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Monthly Organizational Expenses
export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  amount: integer('amount').notNull(),
  expenseDate: text('expense_date').notNull(), // YYYY-MM-DD
  recordedBy: text('recorded_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Extra Funds / Special Grants / Emergency Donations
export const extraFunds = pgTable('extra_funds', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  source: text('source').notNull(),
  amount: integer('amount').notNull(),
  receivedDate: text('received_date').notNull(), // YYYY-MM-DD
  notes: text('notes'),
  recordedBy: text('recorded_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Simultaneous Active Admin Sessions (enforces adjustable login cap & IP tracking)
export const adminSessions = pgTable('admin_sessions', {
  id: serial('id').primaryKey(),
  sessionToken: text('session_token').notNull().unique(),
  userUid: text('user_uid').notNull(),
  email: text('email').notNull(),
  ipAddress: text('ip_address').notNull(),
  userAgent: text('user_agent'),
  isActive: boolean('is_active').notNull().default(true),
  loggedInAt: timestamp('logged_in_at').defaultNow().notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  endedAt: timestamp('ended_at'),
});

// Admin Security & IP Audit Log
export const adminLoginLogs = pgTable('admin_login_logs', {
  id: serial('id').primaryKey(),
  email: text('email').notNull(),
  ipAddress: text('ip_address').notNull(),
  userAgent: text('user_agent'),
  outcome: text('outcome').notNull(), // 'allowed' | 'blocked_limit' | 'blocked_unauthorized' | 'logged_out' | 'revoked'
  reason: text('reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// System Settings (Adjustable Active Admin Limit)
export const systemSettings = pgTable('system_settings', {
  id: integer('id').primaryKey(),
  maxActiveAdmins: integer('max_active_admins').notNull().default(3),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
