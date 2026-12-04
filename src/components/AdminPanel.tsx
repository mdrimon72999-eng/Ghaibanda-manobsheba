import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  KeyRound,
  LogOut,
  Plus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type {
  AdminDashboardData,
  Expense,
  ExtraFund,
  Member,
  Payment,
} from '../types';

export interface ActiveAdminAuth {
  idToken: string;
  sessionToken: string;
  ipAddress: string;
  loggedInAt: string;
  maxActiveAdmins: number;
  user: {
    id: number;
    uid: string;
    email: string;
    displayName: string | null;
    role: string;
  };
}

interface AdminPanelProps {
  adminAuth: ActiveAdminAuth | null;
  onAdminAuthChange: (authState: ActiveAdminAuth | null) => void;
  members: Member[];
  expenses: Expense[];
  extraFunds: ExtraFund[];
  onRefreshPublic: () => Promise<void>;
}

type AdminSubTab = 'payments' | 'funds' | 'members' | 'registrations' | 'security';

const DESIGNATION_PRESETS = [
  'সভাপতি · President',
  'সহ-সভাপতি · Vice President',
  'সাধারণ সম্পাদক · General Secretary',
  'যুগ্ম সাধারণ সম্পাদক · Joint Secretary',
  'কোষাধ্যক্ষ · Treasurer',
  'সাংগঠনিক সম্পাদক · Organizing Secretary',
  'প্রচার সম্পাদক · Publicity Secretary',
  'কার্যকরী সদস্য · Executive Member',
  'সাধারণ সদস্য · General Member',
];

export function AdminPanel({
  adminAuth,
  onAdminAuthChange,
  members,
  expenses,
  extraFunds,
  onRefreshPublic,
}: AdminPanelProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('payments');
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // SMS Auto-Verify Simulator state
  const [smsTrxId, setSmsTrxId] = useState('');
  const [smsAmount, setSmsAmount] = useState('');
  const [smsGateway, setSmsGateway] = useState('bKash');
  const [smsSender, setSmsSender] = useState('01700-000000');

  // Expense form state
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('ত্রাণ বিতরণ · Relief');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));

  // Extra Fund form state
  const [efTitle, setEfTitle] = useState('');
  const [efSource, setEfSource] = useState('');
  const [efAmount, setEfAmount] = useState('');
  const [efDate, setEfDate] = useState(new Date().toISOString().slice(0, 10));
  const [efNotes, setEfNotes] = useState('');

  // Member form state
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [memName, setMemName] = useState('');
  const [memDesignation, setMemDesignation] = useState(DESIGNATION_PRESETS[8]);
  const [memType, setMemType] = useState<'executive' | 'general'>('general');
  const [memPhone, setMemPhone] = useState('');
  const [memEmail, setMemEmail] = useState('');
  const [memDistrict, setMemDistrict] = useState('');

  // Security settings state
  const [maxLimitInput, setMaxLimitInput] = useState('3');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'super_admin'>('admin');

  const fetchDashboard = useCallback(async () => {
    if (!adminAuth) return;
    setLoading(true);
    try {
      const currentUser = auth.currentUser;
      const freshToken = currentUser ? await currentUser.getIdToken() : adminAuth.idToken;
      const res = await fetch('/api/admin/dashboard', {
        headers: {
          Authorization: `Bearer ${freshToken}`,
          'x-admin-session': adminAuth.sessionToken,
        },
      });
      const payload = await res.json();
      if (res.status === 401) {
        onAdminAuthChange(null);
        setErrorMsg(payload.error || 'Admin session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        setErrorMsg(payload.error || 'Failed to load admin dashboard.');
        return;
      }
      setDashboard(payload);
      setMaxLimitInput(String(payload.settings?.maxActiveAdmins ?? 3));
    } catch {
      setErrorMsg('Network error loading admin data.');
    } finally {
      setLoading(false);
    }
  }, [adminAuth, onAdminAuthChange]);

  useEffect(() => {
    if (adminAuth) {
      fetchDashboard();
    }
  }, [adminAuth, fetchDashboard]);

  async function adminFetch(url: string, options: RequestInit = {}) {
    if (!adminAuth) throw new Error('Not authenticated');
    const currentUser = auth.currentUser;
    const freshToken = currentUser ? await currentUser.getIdToken() : adminAuth.idToken;
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${freshToken}`,
        'x-admin-session': adminAuth.sessionToken,
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (res.status === 401) {
      onAdminAuthChange(null);
      throw new Error(data.error || 'Session expired');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  }

  async function handleGoogleLogin() {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setLoginLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();

      const res = await fetch('/api/admin/session/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        await signOut(auth).catch(() => {});
        setErrorMsg(data.error || 'Admin login blocked.');
        return;
      }

      onAdminAuthChange({
        idToken,
        sessionToken: data.sessionToken,
        ipAddress: data.ipAddress,
        loggedInAt: data.loggedInAt,
        maxActiveAdmins: data.maxActiveAdmins,
        user: data.user,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google authentication cancelled or failed.';
      setErrorMsg(message);
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleSignOut() {
    setErrorMsg(null);
    if (adminAuth) {
      try {
        const currentUser = auth.currentUser;
        const freshToken = currentUser ? await currentUser.getIdToken() : adminAuth.idToken;
        await fetch('/api/admin/session/end', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${freshToken}`,
            'x-admin-session': adminAuth.sessionToken,
          },
        });
      } catch {
        // Proceed with local signout regardless
      }
    }
    await signOut(auth).catch(() => {});
    onAdminAuthChange(null);
    setDashboard(null);
  }

  async function handlePaymentDecision(id: number, status: 'approved' | 'rejected') {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await adminFetch(`/api/admin/payments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedbackMsg(`Payment #${id} marked as ${status}.`);
      await Promise.all([fetchDashboard(), onRefreshPublic()]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update payment.');
    }
  }

  async function handleSmsAutoVerifyTest(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const currentUser = auth.currentUser;
      const freshToken = currentUser ? await currentUser.getIdToken() : adminAuth?.idToken;
      const res = await fetch('/api/payments/webhook/auto-verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${freshToken}`,
        },
        body: JSON.stringify({
          trxId: smsTrxId,
          amount: Number(smsAmount),
          gateway: smsGateway,
          senderPhone: smsSender,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'No pending transaction matched.');
        return;
      }
      setFeedbackMsg(
        `SMS Gateway verified ${data.payment.trxId} (৳ ${data.payment.amount}). Total Fund updated automatically.`
      );
      setSmsTrxId('');
      setSmsAmount('');
      await Promise.all([fetchDashboard(), onRefreshPublic()]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Auto-verify simulation failed.');
    }
  }

  async function handleSaveExpense(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const body = JSON.stringify({
        title: expTitle,
        category: expCategory,
        description: expDesc,
        amount: Number(expAmount),
        expenseDate: expDate,
      });
      if (editingExpenseId) {
        await adminFetch(`/api/admin/expenses/${editingExpenseId}`, {
          method: 'PATCH',
          body,
        });
        setFeedbackMsg('Expense updated.');
      } else {
        await adminFetch('/api/admin/expenses', { method: 'POST', body });
        setFeedbackMsg('Monthly expense recorded.');
      }
      setEditingExpenseId(null);
      setExpTitle('');
      setExpDesc('');
      setExpAmount('');
      await onRefreshPublic();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save expense.');
    }
  }

  async function handleDeleteExpense(id: number) {
    setErrorMsg(null);
    try {
      await adminFetch(`/api/admin/expenses/${id}`, { method: 'DELETE' });
      setFeedbackMsg('Expense removed.');
      await onRefreshPublic();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete expense.');
    }
  }

  async function handleSaveExtraFund(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await adminFetch('/api/admin/extra-funds', {
        method: 'POST',
        body: JSON.stringify({
          title: efTitle,
          source: efSource,
          amount: Number(efAmount),
          receivedDate: efDate,
          notes: efNotes,
        }),
      });
      setEfTitle('');
      setEfSource('');
      setEfAmount('');
      setEfNotes('');
      setFeedbackMsg('Extra fund entry added to ledger.');
      await onRefreshPublic();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add extra fund.');
    }
  }

  async function handleDeleteExtraFund(id: number) {
    setErrorMsg(null);
    try {
      await adminFetch(`/api/admin/extra-funds/${id}`, { method: 'DELETE' });
      setFeedbackMsg('Extra fund entry deleted.');
      await onRefreshPublic();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete extra fund.');
    }
  }

  async function handleSaveMember(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const body = JSON.stringify({
        fullName: memName,
        designation: memDesignation,
        memberType: memType,
        phone: memPhone,
        email: memEmail,
        district: memDistrict,
      });
      if (editingMemberId) {
        await adminFetch(`/api/admin/members/${editingMemberId}`, {
          method: 'PATCH',
          body,
        });
        setFeedbackMsg('Member profile updated.');
      } else {
        await adminFetch('/api/admin/members', { method: 'POST', body });
        setFeedbackMsg('Member added to directory.');
      }
      setEditingMemberId(null);
      setMemName('');
      setMemPhone('');
      setMemEmail('');
      setMemDistrict('');
      await onRefreshPublic();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save member.');
    }
  }

  async function handleDeleteMember(id: number) {
    setErrorMsg(null);
    try {
      await adminFetch(`/api/admin/members/${id}`, { method: 'DELETE' });
      setFeedbackMsg('Member removed from directory.');
      await onRefreshPublic();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove member.');
    }
  }

  async function handleRegStatus(id: number, status: 'pending' | 'reviewed' | 'archived') {
    setErrorMsg(null);
    try {
      await adminFetch(`/api/admin/national-registrations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedbackMsg(`Registration #${id} marked as ${status}.`);
      await fetchDashboard();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update registration.');
    }
  }

  async function handleUpdateLoginLimit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const updated = await adminFetch('/api/admin/settings/login-limit', {
        method: 'PATCH',
        body: JSON.stringify({ maxActiveAdmins: Number(maxLimitInput) }),
      });
      setFeedbackMsg(
        `Simultaneous active admin limit updated to ${updated.maxActiveAdmins}.`
      );
      await fetchDashboard();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update limit.');
    }
  }

  async function handleRevokeSession(sessionId: number) {
    setErrorMsg(null);
    try {
      await adminFetch(`/api/admin/sessions/${sessionId}/revoke`, { method: 'POST' });
      setFeedbackMsg('Active admin session revoked.');
      await fetchDashboard();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to revoke session.');
    }
  }

  async function handleAddAdminUser(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await adminFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ email: newAdminEmail, role: newAdminRole }),
      });
      setNewAdminEmail('');
      setFeedbackMsg('Admin account authorized.');
      await fetchDashboard();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to authorize admin.');
    }
  }

  async function handleRemoveAdminUser(userId: number) {
    setErrorMsg(null);
    try {
      await adminFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
      setFeedbackMsg('Admin access deactivated.');
      await fetchDashboard();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to deactivate admin.');
    }
  }

  function fillSmsFromPayment(p: Payment) {
    setSmsTrxId(p.trxId);
    setSmsAmount(String(p.amount));
    setSmsGateway(p.gateway);
    setSmsSender(p.memberPhone);
  }

  // Unauthenticated Admin Gate
  if (!adminAuth) {
    return (
      <section className="max-w-lg mx-auto">
        <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-emerald-950/10 text-emerald-900 flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6" />
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-stone-900">
              High-Security Admin Portal
            </h2>
            <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
              নিরাপদ অ্যাডমিন প্যানেল · Sign in to manage funds, verify monthly subscriptions,
              review isolated national registrations, and monitor active admin IP sessions.
            </p>
          </div>

          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-left text-xs text-stone-600 space-y-1.5">
            <p className="font-semibold text-stone-900">Active Security Controls:</p>
            <p>· Real-time IP address & login timestamp logging on every sign-in.</p>
            <p>· Simultaneous active admin session cap enforced server-side.</p>
            <p>· First authorized Google account automatically claims Super Admin.</p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 text-left flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loginLoading}
            onClick={handleGoogleLogin}
            className="w-full min-h-[48px] px-5 py-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            {loginLoading ? 'Verifying Credentials & IP...' : 'Sign In with Google (Admin)'}
          </button>
        </div>
      </section>
    );
  }

  const isSuperAdmin = adminAuth.user.role === 'super_admin';
  const activeCount = dashboard?.activeSessions.length ?? 1;
  const maxActive = dashboard?.settings.maxActiveAdmins ?? adminAuth.maxActiveAdmins;

  return (
    <section className="space-y-6">
      {/* Admin Session Header Card */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span className="font-semibold text-emerald-900 uppercase tracking-wide">
              {isSuperAdmin ? 'Super Admin' : 'Admin'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">IP: {adminAuth.ipAddress}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              Active Slots: {activeCount}/{maxActive}
            </span>
          </div>
          <h2 className="font-display text-xl font-bold text-stone-900 mt-1">
            {adminAuth.user.displayName || adminAuth.user.email}
          </h2>
          <p className="text-xs text-stone-500">{adminAuth.user.email}</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchDashboard}
            disabled={loading}
            className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
          >
            {loading ? 'Refreshing...' : 'Refresh Data'}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedbackMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-stone-100 rounded-xl border border-stone-200 overflow-x-auto">
        {(
          [
            { id: 'payments', label: 'Payments & SMS Auto-Verify' },
            { id: 'funds', label: 'Expenses & Extra Funds' },
            { id: 'members', label: 'Manage Members' },
            { id: 'registrations', label: 'National Registrations (Isolated)' },
            { id: 'security', label: 'Security & IP Limits' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === tab.id
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUBTAB 1: Payments & Auto-Verify Webhook */}
      {subTab === 'payments' && dashboard && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* SMS Payment Gateway Webhook Simulator */}
          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <Radio className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-base font-bold text-stone-900">
                  SMS Auto-Verification Gateway
                </h3>
                <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">
                  External SMS forwarders post to{' '}
                  <code className="font-mono text-stone-800">
                    /api/payments/webhook/auto-verify
                  </code>{' '}
                  to auto-approve matching pending TrxID + Amount.
                </p>
              </div>
            </div>

            <form onSubmit={handleSmsAutoVerifyTest} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Gateway
                </label>
                <select
                  value={smsGateway}
                  onChange={(e) => setSmsGateway(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl"
                >
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Rocket">Rocket</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    SMS TrxID
                  </label>
                  <input
                    type="text"
                    required
                    value={smsTrxId}
                    onChange={(e) => setSmsTrxId(e.target.value.toUpperCase())}
                    placeholder="BKS4C90Z22"
                    className="w-full min-h-[42px] px-3 py-2 text-sm font-mono uppercase bg-white border border-stone-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    SMS Amount (৳)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={smsAmount}
                    onChange={(e) => setSmsAmount(e.target.value)}
                    placeholder="500"
                    className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-white border border-stone-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Sender Mobile (From SMS)
                </label>
                <input
                  type="text"
                  value={smsSender}
                  onChange={(e) => setSmsSender(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-white border border-stone-200 rounded-xl"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Trigger SMS Auto-Verification Match
              </button>
            </form>
          </div>

          {/* Payment Approval Cards */}
          <div className="lg:col-span-7 space-y-3">
            {dashboard.payments.map((p) => (
              <article
                key={p.id}
                className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs text-stone-500">
                    <span className="font-semibold text-stone-800">{p.gateway}</span>
                    {' · '}
                    <span className="font-mono">{p.trxId}</span>
                    {' · '}
                    <span className="font-mono">{p.subscriptionMonth}</span>
                  </p>
                  <h4 className="font-display text-base font-bold text-stone-900 mt-0.5">
                    {p.memberName}
                  </h4>
                  <p className="text-xs text-stone-500 font-mono mt-0.5">{p.memberPhone}</p>
                  <p className="text-xs mt-1.5 font-semibold">
                    {p.status === 'pending' && (
                      <span className="inline-flex items-center gap-1 text-amber-800">
                        <Clock className="w-3.5 h-3.5" />
                        Pending Verification
                      </span>
                    )}
                    {p.status === 'approved' && (
                      <span className="inline-flex items-center gap-1 text-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approved ({p.verifiedBy || 'Admin'})
                      </span>
                    )}
                    {p.status === 'rejected' && (
                      <span className="inline-flex items-center gap-1 text-red-700">
                        <XCircle className="w-3.5 h-3.5" />
                        Rejected
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <span className="font-mono text-lg font-bold text-stone-900 tabular-nums">
                    ৳ {p.amount.toLocaleString()}
                  </span>

                  {p.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fillSmsFromPayment(p)}
                        className="px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
                      >
                        Prefill SMS Test
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePaymentDecision(p.id, 'approved')}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-900 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePaymentDecision(p.id, 'rejected')}
                        className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 2: Expenses & Extra Funds */}
      {subTab === 'funds' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Expense Form & Cards */}
          <div className="space-y-4">
            <form
              onSubmit={handleSaveExpense}
              className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-display text-base font-bold text-stone-900">
                {editingExpenseId ? 'Edit Monthly Expense' : 'Add Monthly Expense'}
              </h3>
              <input
                type="text"
                required
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="Expense Title (e.g. Flood Relief Food Kits)"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  placeholder="Category"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="Amount (৳)"
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-stone-200 rounded-xl"
                />
              </div>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-stone-200 rounded-xl"
              />
              <textarea
                rows={2}
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Clear description of expense purpose & beneficiaries"
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-xl"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  {editingExpenseId ? 'Update Expense' : 'Record Expense'}
                </button>
                {editingExpenseId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingExpenseId(null);
                      setExpTitle('');
                      setExpDesc('');
                      setExpAmount('');
                    }}
                    className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-stone-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="space-y-3">
              {expenses.map((exp) => (
                <article
                  key={exp.id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-stone-500 font-mono">
                      {exp.category} · {exp.expenseDate}
                    </p>
                    <h4 className="font-display text-sm font-bold text-stone-900 mt-0.5">
                      {exp.title}
                    </h4>
                    <p className="text-xs text-stone-600 mt-1">{exp.description}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="font-mono text-sm font-bold text-amber-900 tabular-nums">
                      ৳ {exp.amount.toLocaleString()}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit ${exp.title}`}
                        onClick={() => {
                          setEditingExpenseId(exp.id);
                          setExpTitle(exp.title);
                          setExpCategory(exp.category);
                          setExpDesc(exp.description);
                          setExpAmount(String(exp.amount));
                          setExpDate(exp.expenseDate);
                        }}
                        className="p-2 text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${exp.title}`}
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Extra Funds Form & Cards */}
          <div className="space-y-4">
            <form
              onSubmit={handleSaveExtraFund}
              className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-display text-base font-bold text-stone-900">
                Add Extra Fund / Special Grant (এক্সট্রা টাকা)
              </h3>
              <input
                type="text"
                required
                value={efTitle}
                onChange={(e) => setEfTitle(e.target.value)}
                placeholder="Fund Title (e.g. Emergency Flood Grant)"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={efSource}
                  onChange={(e) => setEfSource(e.target.value)}
                  placeholder="Donor / Source"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={efAmount}
                  onChange={(e) => setEfAmount(e.target.value)}
                  placeholder="Amount (৳)"
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-stone-200 rounded-xl"
                />
              </div>
              <input
                type="date"
                required
                value={efDate}
                onChange={(e) => setEfDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-stone-200 rounded-xl"
              />
              <input
                type="text"
                value={efNotes}
                onChange={(e) => setEfNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Extra Fund
              </button>
            </form>

            <div className="space-y-3">
              {extraFunds.map((ef) => (
                <article
                  key={ef.id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-stone-500 font-mono">
                      {ef.source} · {ef.receivedDate}
                    </p>
                    <h4 className="font-display text-sm font-bold text-stone-900 mt-0.5">
                      {ef.title}
                    </h4>
                    {ef.notes && <p className="text-xs text-stone-600 mt-1">{ef.notes}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="font-mono text-sm font-bold text-emerald-900 tabular-nums">
                      + ৳ {ef.amount.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete ${ef.title}`}
                      onClick={() => handleDeleteExtraFund(ef.id)}
                      className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: Manage Member Directory */}
      {subTab === 'members' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveMember}
            className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-display text-base font-bold text-stone-900">
              {editingMemberId ? 'Edit Member Details' : 'Add Official Member'}
            </h3>
            <input
              type="text"
              required
              value={memName}
              onChange={(e) => setMemName(e.target.value)}
              placeholder="Full Name"
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={memType}
                onChange={(e) =>
                  setMemType(e.target.value === 'executive' ? 'executive' : 'general')
                }
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl"
              >
                <option value="executive">Executive Committee</option>
                <option value="general">General Member</option>
              </select>
              <input
                type="text"
                required
                list="designation-list"
                value={memDesignation}
                onChange={(e) => setMemDesignation(e.target.value)}
                placeholder="Designation (পদবি)"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
              />
              <datalist id="designation-list">
                {DESIGNATION_PRESETS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="tel"
                required
                value={memPhone}
                onChange={(e) => setMemPhone(e.target.value)}
                placeholder="Mobile Number"
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-stone-200 rounded-xl"
              />
              <input
                type="text"
                value={memDistrict}
                onChange={(e) => setMemDistrict(e.target.value)}
                placeholder="District"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
              />
            </div>
            <input
              type="email"
              value={memEmail}
              onChange={(e) => setMemEmail(e.target.value)}
              placeholder="Email (optional)"
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
            />

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                {editingMemberId ? 'Save Changes' : 'Add to Member Directory'}
              </button>
              {editingMemberId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMemberId(null);
                    setMemName('');
                    setMemPhone('');
                    setMemEmail('');
                    setMemDistrict('');
                  }}
                  className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-stone-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {members.map((m) => (
              <article
                key={m.id}
                className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-emerald-800">{m.designation}</p>
                  <h4 className="font-display text-sm font-bold text-stone-900 mt-0.5">
                    {m.fullName}
                  </h4>
                  <p className="text-xs text-stone-500 font-mono mt-1">
                    {m.phone} {m.district ? `· ${m.district}` : ''}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMemberId(m.id);
                      setMemName(m.fullName);
                      setMemDesignation(m.designation);
                      setMemType(m.memberType);
                      setMemPhone(m.phone);
                      setMemEmail(m.email || '');
                      setMemDistrict(m.district || '');
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMember(m.id)}
                    className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 4: Isolated National Registrations */}
      {subTab === 'registrations' && dashboard && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 text-xs text-stone-600">
            <span className="font-semibold text-stone-900">Strict Table Separation:</span> These
            entries come exclusively from the{' '}
            <code className="font-mono text-stone-800">national_registrations</code> table and are
            never automatically merged into the active Member Directory.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dashboard.nationalRegistrations.map((reg) => (
              <article
                key={reg.id}
                className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                    <span className="font-mono">
                      REG-{String(reg.id).padStart(4, '0')} · {reg.district}
                      {reg.upazila ? `, ${reg.upazila}` : ''}
                    </span>
                    <span className="font-semibold capitalize text-stone-800">
                      Status: {reg.status}
                    </span>
                  </div>

                  <h4 className="font-display text-base font-bold text-stone-900 mt-1">
                    {reg.fullName}
                  </h4>

                  <p className="text-xs text-stone-600 font-mono mt-1">
                    {reg.phone}
                    {reg.email ? ` · ${reg.email}` : ''}
                    {reg.nidLast4 ? ` · NID ****${reg.nidLast4}` : ''}
                  </p>

                  {reg.occupation && (
                    <p className="text-xs text-stone-500 mt-1">Occupation: {reg.occupation}</p>
                  )}
                  {reg.motivation && (
                    <p className="text-xs text-stone-600 mt-2 leading-relaxed">
                      {reg.motivation}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => handleRegStatus(reg.id, 'reviewed')}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-900 hover:bg-emerald-800 rounded-lg cursor-pointer"
                  >
                    Mark Reviewed
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRegStatus(reg.id, 'pending')}
                    className="px-3 py-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
                  >
                    Pending
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRegStatus(reg.id, 'archived')}
                    className="px-3 py-1.5 text-xs font-medium text-stone-600 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-lg cursor-pointer"
                  >
                    Archive
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 5: Security, IP Tracking & Adjustable Active Admin Limit */}
      {subTab === 'security' && dashboard && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Adjustable Active Admin Limit Card */}
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-base font-bold text-stone-900">
                    Simultaneous Active Admin Limit
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Currently <span className="font-mono font-bold">{activeCount}</span> of{' '}
                    <span className="font-mono font-bold">{maxActive}</span> slots occupied.
                  </p>
                </div>
              </div>

              {isSuperAdmin ? (
                <form onSubmit={handleUpdateLoginLimit} className="flex items-end gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="max-admins-input"
                      className="block text-xs font-semibold text-stone-700 mb-1.5"
                    >
                      Max Simultaneous Admin Logins (1–50)
                    </label>
                    <input
                      id="max-admins-input"
                      type="number"
                      min={1}
                      max={50}
                      required
                      value={maxLimitInput}
                      onChange={(e) => setMaxLimitInput(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-stone-200 rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    Save Limit
                  </button>
                </form>
              ) : (
                <p className="text-xs text-stone-500">
                  Only Super Admin can modify the simultaneous login limit.
                </p>
              )}
            </div>

            {/* Authorize Admin Accounts Card */}
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-stone-900">
                Authorized Admin Accounts
              </h3>

              {isSuperAdmin && (
                <form onSubmit={handleAddAdminUser} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="admin.email@gmail.com"
                    className="flex-1 min-h-[42px] px-3 py-2 text-sm border border-stone-200 rounded-xl"
                  />
                  <select
                    value={newAdminRole}
                    onChange={(e) =>
                      setNewAdminRole(
                        e.target.value === 'super_admin' ? 'super_admin' : 'admin'
                      )
                    }
                    className="min-h-[42px] px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl"
                  >
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    Authorize
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {dashboard.adminUsers.map((u) => (
                  <div
                    key={u.id}
                    className="border border-stone-200 rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 truncate">
                        {u.email}
                      </p>
                      <p className="text-xs text-stone-500">
                        Role: {u.role} · {u.isActive ? 'Active' : 'Deactivated'}
                      </p>
                    </div>
                    {isSuperAdmin && u.id !== adminAuth.user.id && u.isActive && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAdminUser(u.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer inline-flex items-center gap-1"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Active Sessions (Card Grid) */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-stone-900">
              Live Active Admin Sessions ({dashboard.activeSessions.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {dashboard.activeSessions.map((sess) => (
                <article
                  key={sess.id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-emerald-800 font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5" />
                        Active Session
                      </span>
                      <span className="font-mono text-stone-500">
                        {sess.sessionToken === adminAuth.sessionToken ? 'This Device' : 'Remote'}
                      </span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-stone-900 truncate">
                      {sess.email}
                    </h4>
                    <p className="text-xs font-mono text-stone-700 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      IP: {sess.ipAddress}
                    </p>
                    <p className="text-xs text-stone-500 font-mono">
                      Login: {new Date(sess.loggedInAt).toLocaleString()}
                    </p>
                  </div>

                  {isSuperAdmin && sess.sessionToken !== adminAuth.sessionToken && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(sess.id)}
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl cursor-pointer"
                    >
                      Force Logout Session
                    </button>
                  )}
                </article>
              ))}
            </div>
          </div>

          {/* Admin IP & Security Audit Log Cards */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-stone-900">
              Admin Login & IP Audit History
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dashboard.loginLogs.map((log) => (
                <article
                  key={log.id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-stone-500">
                      IP: {log.ipAddress} · {new Date(log.createdAt).toLocaleString()}
                    </p>
                    <h4 className="text-sm font-semibold text-stone-900 mt-0.5 truncate">
                      {log.email}
                    </h4>
                    {log.reason && (
                      <p className="text-xs text-stone-600 mt-1">{log.reason}</p>
                    )}
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      log.outcome === 'allowed'
                        ? 'text-emerald-800'
                        : log.outcome.startsWith('blocked')
                          ? 'text-red-700'
                          : 'text-stone-600'
                    }`}
                  >
                    {log.outcome}
                  </span>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
