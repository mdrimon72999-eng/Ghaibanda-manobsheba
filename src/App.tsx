import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Landmark,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { APP_CONFIG } from './config/appConfig';
import { Navbar, MobileBottomNav } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { FundDashboardCards } from './components/FundDashboardCards';
import { MemberDirectory } from './components/MemberDirectory';
import { FundAndSubscriptionView } from './components/FundAndSubscriptionView';
import { NationalRegistrationView } from './components/NationalRegistrationView';
import { AdminPanel, type ActiveAdminAuth } from './components/AdminPanel';
import { Footer } from './components/Footer';
import type { NavTab, OverviewData } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adminAuth, setAdminAuth] = useState<ActiveAdminAuth | null>(null);

  // Sync browser page title dynamically from APP_CONFIG
  useEffect(() => {
    document.title = APP_CONFIG.appTitle;
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/overview');
      const payload = await res.json();
      if (!res.ok) {
        setLoadError(payload.error || 'Could not load organization data.');
      } else {
        setOverview(payload);
        setLoadError(null);
      }
    } catch {
      setLoadError('Network error while connecting to server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Poll gently while on Funds/Subscriptions so external SMS Gateway approvals appear live
  useEffect(() => {
    if (activeTab !== 'subscriptions') return;
    const timer = setInterval(() => {
      loadOverview();
    }, 15000);
    return () => clearInterval(timer);
  }, [activeTab, loadOverview]);

  function handleTabChange(tab: NavTab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-stone-900">
      <Navbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        isAdminSignedIn={Boolean(adminAuth)}
      />

      <main className="flex-1">
        {activeTab === 'overview' && (
          <HeroBanner
            onPrimaryCta={() => handleTabChange('subscriptions')}
            onSecondaryCta={() => handleTabChange('registration')}
          />
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
          {loading && !overview ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="bg-white border border-stone-200 rounded-2xl p-5 h-32 animate-pulse"
                />
              ))}
            </div>
          ) : loadError && !overview ? (
            <div className="bg-white border border-red-200 rounded-2xl p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-red-800">{loadError}</p>
              <button
                type="button"
                onClick={loadOverview}
                className="min-h-[42px] px-4 py-2 bg-emerald-900 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : overview ? (
            <>
              {/* OVERVIEW HOME VIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-10">
                  <section className="space-y-4">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <h2 className="font-display text-xl sm:text-2xl font-bold text-stone-900">
                          Financial Transparency Snapshot
                        </h2>
                        <p className="text-sm text-stone-600 mt-0.5">
                          স্বচ্ছ তহবিল ও মাসিক হিসাব · Verified community ledger
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabChange('subscriptions')}
                        className="text-xs sm:text-sm font-semibold text-emerald-900 hover:text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        Full Ledger <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>

                    <FundDashboardCards summary={overview.summary} />
                  </section>

                  {/* Quick Module Navigation Cards */}
                  <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <button
                      type="button"
                      onClick={() => handleTabChange('members')}
                      className="text-left bg-white border border-stone-200 hover:border-emerald-800/40 rounded-2xl p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-emerald-800">
                            {overview.summary.activeMembersCount} Active Members
                          </p>
                          <h3 className="font-display text-lg font-bold text-stone-900 mt-1">
                            Member Directory
                          </h3>
                          <p className="text-xs text-stone-600 mt-1">
                            সদস্য তালিকা ও পদবি · Executive committee and general volunteer profiles.
                          </p>
                        </div>
                        <Users className="w-5 h-5 text-stone-400 shrink-0" />
                      </div>
                      <span className="text-xs font-semibold text-emerald-900 inline-flex items-center gap-1">
                        Browse Directory <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTabChange('subscriptions')}
                      className="text-left bg-white border border-stone-200 hover:border-emerald-800/40 rounded-2xl p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-emerald-800">
                            bKash · Nagad · Rocket
                          </p>
                          <h3 className="font-display text-lg font-bold text-stone-900 mt-1">
                            Monthly Subscription
                          </h3>
                          <p className="text-xs text-stone-600 mt-1">
                            মাসিক চাঁদা ও অটো ভেরিফিকেশন · Submit TrxID for instant SMS gateway
                            verification.
                          </p>
                        </div>
                        <Wallet className="w-5 h-5 text-stone-400 shrink-0" />
                      </div>
                      <span className="text-xs font-semibold text-emerald-900 inline-flex items-center gap-1">
                        Submit Payment <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTabChange('registration')}
                      className="text-left bg-white border border-stone-200 hover:border-emerald-800/40 rounded-2xl p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-emerald-800">
                            Independent Registry
                          </p>
                          <h3 className="font-display text-lg font-bold text-stone-900 mt-1">
                            National Registration
                          </h3>
                          <p className="text-xs text-stone-600 mt-1">
                            জাতীয় রেজিস্ট্রেশন সেকশন · Apply separately as a new volunteer across
                            Bangladesh.
                          </p>
                        </div>
                        <UserPlus className="w-5 h-5 text-stone-400 shrink-0" />
                      </div>
                      <span className="text-xs font-semibold text-emerald-900 inline-flex items-center gap-1">
                        Open Form <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </section>

                  {/* Executive Leadership Preview Cards */}
                  <section className="space-y-4">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <h2 className="font-display text-xl font-bold text-stone-900">
                          Executive Committee
                        </h2>
                        <p className="text-xs text-stone-600 mt-0.5">
                          কার্যকরী পরিষদ · Elected office bearers
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabChange('members')}
                        className="text-xs font-semibold text-emerald-900 hover:text-emerald-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        All Members <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {overview.members
                        .filter((m) => m.memberType === 'executive')
                        .slice(0, 3)
                        .map((member) => (
                          <article
                            key={member.id}
                            className="bg-white border border-stone-200 rounded-2xl p-5 flex items-center gap-4"
                          >
                            {member.avatarUrl ? (
                              <img
                                src={member.avatarUrl}
                                alt={member.fullName}
                                referrerPolicy="no-referrer"
                                className="w-14 h-14 rounded-xl object-cover border border-stone-200 shrink-0"
                              />
                            ) : (
                              <div className="w-14 h-14 rounded-xl bg-emerald-950/10 text-emerald-900 font-display font-bold flex items-center justify-center shrink-0">
                                {member.fullName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-emerald-800">
                                {member.designation}
                              </p>
                              <h3 className="font-display text-sm sm:text-base font-bold text-stone-900 truncate mt-0.5">
                                {member.fullName}
                              </h3>
                              <p className="text-xs text-stone-500 font-mono mt-0.5">
                                {member.phone}
                              </p>
                            </div>
                          </article>
                        ))}
                    </div>
                  </section>

                  {/* Recent Subscriptions & Expenses Preview */}
                  <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <h3 className="font-display text-lg font-bold text-stone-900">
                        Recent Monthly Subscriptions
                      </h3>
                      {overview.payments.slice(0, 3).map((p) => (
                        <article
                          key={p.id}
                          className="bg-white border border-stone-200 rounded-2xl p-4 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-stone-500">
                              {p.gateway} · <span className="font-mono">{p.trxId}</span>
                            </p>
                            <h4 className="font-display text-sm font-bold text-stone-900 truncate mt-0.5">
                              {p.memberName}
                            </h4>
                            <p className="text-xs mt-1">
                              {p.status === 'approved' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approved
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                                  <Clock className="w-3.5 h-3.5" />
                                  Pending
                                </span>
                              )}
                            </p>
                          </div>
                          <span className="font-mono text-base font-bold text-stone-900 tabular-nums shrink-0">
                            ৳ {p.amount.toLocaleString()}
                          </span>
                        </article>
                      ))}
                    </div>

                    <div className="space-y-3">
                      <h3 className="font-display text-lg font-bold text-stone-900">
                        Recent Humanitarian Expenses
                      </h3>
                      {overview.expenses.slice(0, 3).map((exp) => (
                        <article
                          key={exp.id}
                          className="bg-white border border-stone-200 rounded-2xl p-4 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-stone-500 font-mono">
                              {exp.category} · {exp.expenseDate}
                            </p>
                            <h4 className="font-display text-sm font-bold text-stone-900 truncate mt-0.5">
                              {exp.title}
                            </h4>
                            <p className="text-xs text-stone-600 mt-1 line-clamp-1">
                              {exp.description}
                            </p>
                          </div>
                          <span className="font-mono text-base font-bold text-amber-900 tabular-nums shrink-0">
                            − ৳ {exp.amount.toLocaleString()}
                          </span>
                        </article>
                      ))}
                      {overview.expenses.length === 0 && (
                        <div className="bg-white border border-stone-200 rounded-2xl p-6 text-center text-xs text-stone-500">
                          <Landmark className="w-5 h-5 mx-auto mb-1 text-stone-400" />
                          No expenses recorded yet.
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}

              {activeTab === 'members' && (
                <MemberDirectory members={overview.members} />
              )}

              {activeTab === 'subscriptions' && (
                <FundAndSubscriptionView
                  summary={overview.summary}
                  payments={overview.payments}
                  expenses={overview.expenses}
                  extraFunds={overview.extraFunds}
                  onRefresh={loadOverview}
                />
              )}

              {activeTab === 'registration' && <NationalRegistrationView />}

              {activeTab === 'admin' && (
                <AdminPanel
                  adminAuth={adminAuth}
                  onAdminAuthChange={setAdminAuth}
                  members={overview.members}
                  expenses={overview.expenses}
                  extraFunds={overview.extraFunds}
                  onRefreshPublic={loadOverview}
                />
              )}
            </>
          ) : null}
        </div>
      </main>

      <Footer onNavigate={handleTabChange} />
      <MobileBottomNav activeTab={activeTab} onTabChange={handleTabChange} />
    </div>
  );
}
