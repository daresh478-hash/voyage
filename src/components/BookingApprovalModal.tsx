import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck, Volume2, X } from 'lucide-react';
import type { LanguageCode } from '../types/travel';
import { speakText, stopSpeaking } from '../lib/voice';

export interface PendingBookingPreview {
  itemType: 'transport' | 'hotel' | 'activity' | 'package';
  itemId: string;
  providerName: string;
  itemTitle: string;
  amountInr: number;
  dates: string;
  cancellationPolicy: string;
  remainingBudgetAfterInr: number;
  requiresBudgetOverride: boolean;
  nights?: number;
  travellersCount?: number;
  checkInOrDeparture?: string;
  checkOutOrArrival?: string;
  idempotencyKey: string;
}

interface BookingApprovalModalProps {
  preview: PendingBookingPreview | null;
  language: LanguageCode;
  loading: boolean;
  onApprove: (overspendApproved: boolean) => void;
  onCancel: () => void;
}

export function BookingApprovalModal({
  preview,
  language,
  loading,
  onApprove,
  onCancel,
}: BookingApprovalModalProps) {
  const [overspendChecked, setOverspendChecked] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setOverspendChecked(false);
    setValidationError(null);
    if (preview) {
      const spokenPrompt = `Please review booking details before approval. Provider: ${preview.providerName}. Final amount: ${preview.amountInr} rupees. Dates: ${preview.dates}. Cancellation policy: ${preview.cancellationPolicy}.${
        preview.requiresBudgetOverride
          ? ' Warning: this exceeds your remaining trip budget. Please tick the override box to approve.'
          : ''
      } Tap Approve and Confirm Booking to proceed.`;
      speakText(spokenPrompt, language);
    }
    return () => {
      stopSpeaking();
    };
  }, [preview, language]);

  if (!preview) return null;

  const canConfirm = !preview.requiresBudgetOverride || overspendChecked;

  const handleConfirmClick = () => {
    if (loading) return;
    if (!canConfirm) {
      setValidationError(
        'Please tick the budget override confirmation box above before approving this booking.'
      );
      return;
    }
    setValidationError(null);
    onApprove(overspendChecked);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
            <div>
              <h2 id="approval-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
                Explicit Booking Consent Required
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simulated Hackathon Demo · No real payment is collected
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            aria-label="Close approval modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-5 space-y-3 text-sm">
          <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Service Provider</span>
            <span className="font-semibold text-slate-900 dark:text-white text-right">
              {preview.providerName}
            </span>
          </div>
          <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Selection</span>
            <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
              {preview.itemTitle}
            </span>
          </div>
          <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Dates</span>
            <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
              {preview.dates}
            </span>
          </div>
          <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Final Amount</span>
            <span className="font-mono tabular-nums text-lg font-bold text-sky-700 dark:text-sky-300">
              ₹{preview.amountInr.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Cancellation Conditions
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{preview.cancellationPolicy}</p>
          </div>

          {preview.requiresBudgetOverride && (
            <div
              className={`p-3.5 rounded-xl border space-y-2 transition-colors ${
                validationError
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 dark:border-rose-700'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
              }`}
            >
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Budget Warning: Exceeds remaining budget by ₹
                  {Math.abs(preview.remainingBudgetAfterInr).toLocaleString('en-IN')}
                </span>
              </div>
              <label className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overspendChecked}
                  onChange={(e) => {
                    setOverspendChecked(e.target.checked);
                    if (e.target.checked) setValidationError(null);
                  }}
                  className="mt-0.5 rounded border-amber-400"
                />
                <span>I explicitly approve exceeding my current trip budget for this simulated booking.</span>
              </label>
              {validationError && (
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">{validationError}</p>
              )}
            </div>
          )}

          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
            Idempotency Protection Key: {preview.idempotencyKey}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() =>
              speakText(
                `${preview.providerName}, ${preview.amountInr} rupees, dates ${preview.dates}. ${preview.cancellationPolicy}`,
                language
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Read Aloud</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={handleConfirmClick}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 disabled:opacity-50 rounded-lg shadow-sm cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Verifying...' : 'Approve & Confirm Booking'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
