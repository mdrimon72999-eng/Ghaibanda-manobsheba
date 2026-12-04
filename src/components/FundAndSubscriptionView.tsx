import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Receipt,
  XCircle,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { Expense, ExtraFund, FundSummary, Payment } from '../types';
import { FundDashboardCards } from './FundDashboardCards';
import { ReceiptModal } from './ReceiptModal';

interface FundAndSubscriptionViewProps {
  summary: FundSummary;
  payments: Payment[];
  expenses: Expense[];
  extraFunds: ExtraFund[];
  onRefresh: () => Promise<void>;
}

const GATEWAYS: ('bKash' | 'Nagad' | 'Rocket')[] = ['bKash', 'Nagad', 'Rocket'];

export function FundAndSubscriptionView({
  summary,
  payments,
  expenses,
  extraFunds,
  onRefresh,
}: FundAndSubscriptionViewProps) {
  const [gateway, setGateway] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [amount, setAmount] = useState('500');
  const [trxId, setTrxId] = useState('');
  const [subscriptionMonth, setSubscriptionMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [paymentFilter, setPaymentFilter] = useState<
    'all' | 'approved' | 'pending' | 'rejected'
  >('all');
  const [ledgerSection, setLedgerSection] = useState<'payments' | 'expenses' | 'extra'>(
    'payments'
  );
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);

  const filteredPayments = useMemo(() => {
    if (paymentFilter === 'all') return payments;
    return payments.filter((p) => p.status === paymentFilter);
  }, [payments, paymentFilter]);

  const merchantAccount =
    gateway === 'bKash'
      ? APP_CONFIG.paymentAccounts.bKash
      : gateway === 'Nagad'
        ? APP_CONFIG.paymentAccounts.nagad
        : APP_CONFIG.paymentAccounts.rocket;

  async function handlePaymentSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberName,
          memberPhone,
          gateway,
          amount: Number(amount),
          trxId,
          subscriptionMonth,
          notes,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setSubmitError(payload.error || 'Failed to submit payment.');
      } else {
        setSubmitSuccess(
          `Transaction ${payload.trxId} submitted as Pending. When the SMS Payment Gateway verifies ${payload.trxId} (৳ ${payload.amount}), it will auto-approve and update the Total Fund balance.`
        );
        setMemberName('');
        setMemberPhone('');
        setTrxId('');
        setNotes('');
        await onRefresh();
      }
    } catch {
      setSubmitError('Network error while submitting payment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold text-stone-900">
            Transparent Funds, Subscriptions & Expenses
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            স্বচ্ছ তহবিল, মাসিক চাঁদা ও ব্যয় বিবরণী · Real-time card ledger
          </p>
        </div>
      </div>

      <FundDashboardCards summary={summary} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Subscription Submission Card */}
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6">
          <h3 className="font-display text-lg font-bold text-stone-900">
            Submit Monthly Subscription
          </h3>
          <p className="text-xs text-stone-500 mt-1">
            মাসিক চাঁদা প্রদান · Select bKash, Nagad, or Rocket and enter your unique TrxID.
          </p>

          <form onSubmit={handlePaymentSubmit} className="mt-5 space-y-4">
            {/* Gateway Selector */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-2">
                Mobile Banking Channel
              </label>
              <div className="grid grid-cols-3 gap-2">
                {GATEWAYS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setGateway(item)}
                    className={`min-h-[44px] px-3 py-2 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                      gateway === item
                        ? 'bg-emerald-900 text-white border-emerald-900'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <p className="text-xs text-stone-600 mt-2 font-mono bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                Send To ({gateway}): {merchantAccount}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pay-name"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Member Name
                </label>
                <input
                  id="pay-name"
                  type="text"
                  required
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="e.g. Kamal Uddin"
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
                />
              </div>

              <div>
                <label
                  htmlFor="pay-phone"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Sender Mobile
                </label>
                <input
                  id="pay-phone"
                  type="tel"
                  required
                  value={memberPhone}
                  onChange={(e) => setMemberPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pay-month"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Subscription Month
                </label>
                <input
                  id="pay-month"
                  type="month"
                  required
                  value={subscriptionMonth}
                  onChange={(e) => setSubscriptionMonth(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
                />
              </div>

              <div>
                <label
                  htmlFor="pay-amount"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Amount (BDT ৳)
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  min={10}
                  step={1}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pay-trx"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Unique Transaction ID (TrxID)
              </label>
              <input
                id="pay-trx"
                type="text"
                required
                value={trxId}
                onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                placeholder="e.g. BKS8X41P90"
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono uppercase bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>

            <div>
              <label
                htmlFor="pay-notes"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Reference Note (Optional)
              </label>
              <input
                id="pay-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note for treasurer"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>

            {submitError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {submitSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-4 py-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting Transaction...' : 'Submit Subscription Payment'}
            </button>
          </form>
        </div>

        {/* Card-Based Ledger Column: Payments, Monthly Expenses, Extra Funds */}
        <div className="lg:col-span-7 space-y-4">
          {/* Segmented Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl border border-stone-200">
              <button
                type="button"
                onClick={() => setLedgerSection('payments')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ledgerSection === 'payments'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Subscriptions ({payments.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerSection('expenses')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ledgerSection === 'expenses'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Monthly Expenses ({expenses.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerSection('extra')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ledgerSection === 'extra'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Extra Funds ({extraFunds.length})
              </button>
            </div>

            {ledgerSection === 'payments' && (
              <div className="flex items-center gap-1.5 text-xs">
                {(['all', 'approved', 'pending', 'rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPaymentFilter(status)}
                    className={`px-2.5 py-1.5 rounded-lg capitalize font-medium cursor-pointer transition-colors ${
                      paymentFilter === status
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Payment Cards */}
          {ledgerSection === 'payments' && (
            <div className="space-y-3">
              {filteredPayments.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-500">
                  No subscription records in this view.
                </div>
              ) : (
                filteredPayments.map((payment) => (
                  <article
                    key={payment.id}
                    className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-stone-800">{payment.gateway}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{payment.trxId}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{payment.subscriptionMonth}</span>
                      </div>

                      <h4 className="font-display text-base font-bold text-stone-900 mt-1">
                        {payment.memberName}
                      </h4>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs">
                        {payment.status === 'approved' && (
                          <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approved
                            {payment.verifiedBy === 'auto_sms_gateway'
                              ? ' (Auto SMS Verified)'
                              : payment.verifiedBy
                                ? ` (${payment.verifiedBy})`
                                : ''}
                          </span>
                        )}
                        {payment.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                            <Clock className="w-3.5 h-3.5" />
                            Pending Verification
                          </span>
                        )}
                        {payment.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            Rejected
                          </span>
                        )}
                        <span className="text-stone-400 font-mono">{payment.memberPhone}</span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                      <span className="font-mono text-lg font-bold text-stone-900 tabular-nums">
                        ৳ {payment.amount.toLocaleString()}
                      </span>
                      {payment.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(payment)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 hover:text-emerald-700 cursor-pointer py-1"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          View Receipt
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* Monthly Expense Cards */}
          {ledgerSection === 'expenses' && (
            <div className="space-y-3">
              {expenses.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-500">
                  No monthly expenses recorded yet.
                </div>
              ) : (
                expenses.map((expense) => (
                  <article
                    key={expense.id}
                    className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-amber-800">{expense.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Calendar className="w-3 h-3" />
                          {expense.expenseDate}
                        </span>
                      </div>
                      <h4 className="font-display text-base font-bold text-stone-900 mt-1">
                        {expense.title}
                      </h4>
                      <p className="text-sm text-stone-600 mt-1 leading-relaxed">
                        {expense.description}
                      </p>
                      <p className="text-xs text-stone-400 mt-2">
                        Recorded by {expense.recordedBy}
                      </p>
                    </div>

                    <div className="shrink-0 sm:text-right">
                      <span className="font-mono text-lg font-bold text-amber-900 tabular-nums">
                        − ৳ {expense.amount.toLocaleString()}
                      </span>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* Extra Funds Cards */}
          {ledgerSection === 'extra' && (
            <div className="space-y-3">
              {extraFunds.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-500">
                  No extra funds or grants recorded yet.
                </div>
              ) : (
                extraFunds.map((fund) => (
                  <article
                    key={fund.id}
                    className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-emerald-800">{fund.source}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{fund.receivedDate}</span>
                      </div>
                      <h4 className="font-display text-base font-bold text-stone-900 mt-1">
                        {fund.title}
                      </h4>
                      {fund.notes && (
                        <p className="text-sm text-stone-600 mt-1 leading-relaxed">
                          {fund.notes}
                        </p>
                      )}
                      <p className="text-xs text-stone-400 mt-2">
                        Recorded by {fund.recordedBy}
                      </p>
                    </div>

                    <div className="shrink-0 sm:text-right">
                      <span className="font-mono text-lg font-bold text-emerald-900 tabular-nums">
                        + ৳ {fund.amount.toLocaleString()}
                      </span>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <ReceiptModal payment={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
}
