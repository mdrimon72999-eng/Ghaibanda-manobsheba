import { CheckCircle2, Printer, X } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { Payment } from '../types';

interface ReceiptModalProps {
  payment: Payment | null;
  onClose: () => void;
}

export function ReceiptModal({ payment, onClose }: ReceiptModalProps) {
  if (!payment) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Subscription Payment Receipt"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white border border-stone-200 rounded-2xl max-w-md w-full p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4 no-print">
          <span className="text-sm font-semibold text-stone-900">
            Official Subscription Receipt
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt Header bound dynamically to APP_CONFIG */}
        <div className="text-center py-5 border-b border-dashed border-stone-300">
          <img
            src={APP_CONFIG.logoUrl}
            alt={APP_CONFIG.orgName}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-stone-200 mx-auto mb-2.5 bg-white"
          />
          <h3 className="font-display text-lg font-bold text-stone-900">
            {APP_CONFIG.orgName}
          </h3>
          <p className="text-xs text-stone-500">
            {APP_CONFIG.orgNameBn} · Est. {APP_CONFIG.establishedYear}
          </p>
          <p className="text-xs text-stone-500 mt-0.5">{APP_CONFIG.location}</p>
        </div>

        {/* Receipt Body */}
        <div className="py-5 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Receipt No</span>
            <span className="font-mono font-semibold text-stone-900">
              RCP-{String(payment.id).padStart(5, '0')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Member Name</span>
            <span className="font-semibold text-stone-900 text-right">
              {payment.memberName}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Mobile</span>
            <span className="font-mono text-stone-800">{payment.memberPhone}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Subscription Month</span>
            <span className="font-mono text-stone-800">{payment.subscriptionMonth}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Payment Channel</span>
            <span className="font-semibold text-stone-900">{payment.gateway}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Transaction ID</span>
            <span className="font-mono font-semibold text-stone-900">
              {payment.trxId}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500">Verification</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              {payment.verifiedBy === 'auto_sms_gateway'
                ? 'Auto SMS Verified'
                : 'Admin Verified'}
            </span>
          </div>

          <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
            <span className="font-semibold text-stone-900">Amount Paid</span>
            <span className="font-mono text-xl font-bold text-emerald-900">
              ৳ {payment.amount.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 min-h-[44px] px-4 py-2.5 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
