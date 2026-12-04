import { ArrowDownRight, ArrowUpRight, Landmark, Wallet } from 'lucide-react';
import type { FundSummary } from '../types';

interface FundDashboardCardsProps {
  summary: FundSummary;
}

export function FundDashboardCards({ summary }: FundDashboardCardsProps) {
  const cards = [
    {
      label: 'Total Available Fund',
      labelBn: 'সর্বমোট তহবিল',
      value: `৳ ${summary.totalFund.toLocaleString()}`,
      detail: `Subscriptions + Extra Funds − Total Expenses`,
      icon: Landmark,
      tone: 'text-emerald-900',
    },
    {
      label: 'Monthly Expenses',
      labelBn: 'মাসিক খরচ',
      value: `৳ ${summary.monthlyExpenses.toLocaleString()}`,
      detail: `Period ${summary.activeMonth} · Total spent ৳ ${summary.totalExpenses.toLocaleString()}`,
      icon: ArrowUpRight,
      tone: 'text-amber-800',
    },
    {
      label: 'Extra Funds & Grants',
      labelBn: 'এক্সট্রা টাকা ও অনুদান',
      value: `৳ ${summary.extraFundsTotal.toLocaleString()}`,
      detail: `Special donor & emergency relief inflows`,
      icon: ArrowDownRight,
      tone: 'text-stone-900',
    },
    {
      label: 'Approved Subscriptions',
      labelBn: 'অনুমোদিত মাসিক চাঁদা',
      value: `৳ ${summary.approvedSubscriptions.toLocaleString()}`,
      detail: `${summary.pendingPaymentsCount} pending gateway verification`,
      icon: Wallet,
      tone: 'text-emerald-800',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article
            key={card.label}
            className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-stone-500">{card.label}</p>
                <p className="text-xs text-stone-400 mt-0.5">{card.labelBn}</p>
              </div>
              <Icon className="w-5 h-5 text-stone-400 shrink-0" aria-hidden="true" />
            </div>

            <div className="mt-4">
              <p className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${card.tone}`}>
                {card.value}
              </p>
              <p className="text-xs text-stone-500 mt-2 leading-relaxed">{card.detail}</p>
            </div>
          </article>
        );
      })}
    </div>
  );
}
