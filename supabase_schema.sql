-- ============================================================================
-- Humanitarian & Volunteer Organization Platform - SQL Table Schemas
-- Compatible with PostgreSQL / Supabase (RLS-ready)
-- ============================================================================

-- 1. Authorized Admin Users
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Main Member Directory (Executive & General Members)
-- Strictly separated from national_registrations
CREATE TABLE IF NOT EXISTS members (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  designation TEXT NOT NULL,
  member_type TEXT NOT NULL DEFAULT 'general' CHECK (member_type IN ('executive', 'general')),
  phone TEXT NOT NULL,
  email TEXT,
  avatar_url TEXT,
  district TEXT,
  joined_year TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Independent National Registration Table
-- Strict Rule: Accumulates new applicant data completely separately from members
CREATE TABLE IF NOT EXISTS national_registrations (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  district TEXT NOT NULL,
  upazila TEXT,
  nid_last4 TEXT,
  occupation TEXT,
  motivation TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Monthly Subscription Payments (bKash, Nagad, Rocket)
-- Enforces UNIQUE Transaction ID to prevent duplicate submissions
CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  member_name TEXT NOT NULL,
  member_phone TEXT NOT NULL,
  gateway TEXT NOT NULL CHECK (gateway IN ('bKash', 'Nagad', 'Rocket')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  trx_id TEXT NOT NULL UNIQUE,
  subscription_month TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  verified_by TEXT,
  notes TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Monthly Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  expense_date TEXT NOT NULL,
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Extra Funds / Special Grants
CREATE TABLE IF NOT EXISTS extra_funds (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  source TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  received_date TEXT NOT NULL,
  notes TEXT,
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Active Admin Sessions (IP Tracking & Fixed Simultaneous Login Limit)
CREATE TABLE IF NOT EXISTS admin_sessions (
  id SERIAL PRIMARY KEY,
  session_token TEXT NOT NULL UNIQUE,
  user_uid TEXT NOT NULL,
  email TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  user_agent TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  logged_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ
);

-- 8. Admin Security Audit Logs
CREATE TABLE IF NOT EXISTS admin_login_logs (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  user_agent TEXT,
  outcome TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. System Settings (Adjustable Simultaneous Admin Login Limit)
CREATE TABLE IF NOT EXISTS system_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  max_active_admins INTEGER NOT NULL DEFAULT 3 CHECK (max_active_admins >= 1 AND max_active_admins <= 50),
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO system_settings (id, max_active_admins)
VALUES (1, 3)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- Optional Supabase Row-Level Security (RLS) Reference Policies
-- (Enable these if deploying directly to Supabase Client SDK)
-- ============================================================================
-- ALTER TABLE members ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Public read members" ON members FOR SELECT USING (true);
--
-- ALTER TABLE national_registrations ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Public insert national registration" ON national_registrations FOR INSERT WITH CHECK (true);
--
-- ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Public read approved or own payments" ON payments FOR SELECT USING (true);
-- CREATE POLICY "Public submit pending payment" ON payments FOR INSERT WITH CHECK (status = 'pending');
