import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Plane,
  Plus,
  Printer,
  RefreshCw,
  Share2,
  Train,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  BookingRecord,
  BookingStatus,
  DestinationInfo,
  ItineraryRecord,
} from '../types/travel';
import { api } from '../lib/api';
import { TravelMap } from './TravelMap';
import type { PendingBookingPreview } from './BookingApprovalModal';

interface TripsAndBookingsViewProps {
  mode: 'trips' | 'bookings';
  onSwitchMode: (m: 'trips' | 'bookings') => void;
  itineraries: ItineraryRecord[];
  bookings: BookingRecord[];
  destinations: DestinationInfo[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onRequestBookingApproval: (preview: PendingBookingPreview) => void;
}

function StatusLabel({ status }: { status: BookingStatus }) {
  const palette: Record<BookingStatus, string> = {
    Confirmed: 'text-emerald-700 dark:text-emerald-300',
    Modified: 'text-sky-700 dark:text-sky-300',
    'Pending Approval': 'text-amber-700 dark:text-amber-300',
    Processing: 'text-violet-700 dark:text-violet-300',
    Cancelled: 'text-rose-700 dark:text-rose-300',
    'Refund Pending': 'text-amber-700 dark:text-amber-300',
    Refunded: 'text-teal-700 dark:text-teal-300',
    Failed: 'text-rose-700 dark:text-rose-300',
  };
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold ${palette[status]}`}>
      {status === 'Cancelled' || status === 'Failed' ? (
        <XCircle className="w-3.5 h-3.5" />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5" />
      )}
      <span>{status}</span>
    </span>
  );
}

export function TripsAndBookingsView({
  mode,
  onSwitchMode,
  itineraries,
  bookings,
  destinations,
  onRefresh,
  onToast,
  onRequestBookingApproval,
}: TripsAndBookingsViewProps) {
  const [selectedItinIndex, setSelectedItinIndex] = useState(0);
  const [newActivityText, setNewActivityText] = useState('');
  const [newBudgetInput, setNewBudgetInput] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newDestination, setNewDestination] = useState('');

  // New trip generator state
  const [genOrigin, setGenOrigin] = useState('Chennai');
  const [genDest, setGenDest] = useState('Goa');
  const [genDays, setGenDays] = useState(5);
  const [genBudget, setGenBudget] = useState(15000);
  const [genTravellers, setGenTravellers] = useState(2);
  const [genTransportMode, setGenTransportMode] = useState<'least_cost' | 'train' | 'flight' | 'bus'>('least_cost');
  const [busy, setBusy] = useState(false);

  // Booking reschedule inline form
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRecord | null>(null);
  const [rescheduleIn, setRescheduleIn] = useState('');
  const [rescheduleOut, setRescheduleOut] = useState('');
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);

  const activeItin = itineraries[selectedItinIndex] || itineraries[0];

  const handleGenerateTrip = async () => {
    setBusy(true);
    try {
      await api.createItinerary({
        origin: genOrigin,
        destination: genDest,
        daysCount: genDays,
        budgetInr: genBudget,
        travellersCount: genTravellers,
        preferredTransportMode: genTransportMode,
      });
      onRefresh();
      setSelectedItinIndex(0);
      onToast(`Generated ${genDays}-day ${genDest} itinerary with transport costs included.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to generate trip', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchTransportMode = async (transportMode: 'train' | 'flight' | 'bus') => {
    if (!activeItin) return;
    setBusy(true);
    try {
      await api.updateItinerary(activeItin.id, { transportMode });
      onRefresh();
      onToast(
        transportMode === 'flight'
          ? 'Switched itinerary to Aeroplane (Flight) and updated budget.'
          : transportMode === 'train'
          ? 'Switched itinerary to Train (Least Cost) and updated budget.'
          : 'Switched itinerary transport to Bus.'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to switch transport mode', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePrepareItineraryTransportApproval = async (transportId: string) => {
    if (!activeItin || busy) return;
    setBusy(true);
    try {
      const res = await api.createBooking({
        tripId: activeItin.tripId,
        itemType: 'transport',
        itemId: transportId,
        checkInOrDeparture: activeItin.startDate,
        checkOutOrArrival: activeItin.endDate,
        travellersCount: activeItin.travellersCount,
        nights: Math.max(1, activeItin.daysCount - 1),
        consentAccepted: false,
      });
      onRequestBookingApproval({
        itemType: 'transport',
        itemId: transportId,
        providerName: res.approvalSummary.providerName,
        itemTitle: res.approvalSummary.itemTitle,
        amountInr: res.approvalSummary.amountInr,
        dates: res.approvalSummary.dates,
        cancellationPolicy: res.approvalSummary.cancellationPolicy,
        remainingBudgetAfterInr: res.approvalSummary.remainingBudgetAfterInr,
        requiresBudgetOverride: res.requiresBudgetOverride,
        nights: Math.max(1, activeItin.daysCount - 1),
        travellersCount: activeItin.travellersCount,
        checkInOrDeparture: activeItin.startDate,
        checkOutOrArrival: activeItin.endDate,
        idempotencyKey: `trip-${activeItin.id}-${transportId}-${Date.now()}`,
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not prepare transport approval', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddActivity = async () => {
    if (!activeItin || !newActivityText.trim()) return;
    setBusy(true);
    try {
      await api.updateItinerary(activeItin.id, {
        addActivityTitle: newActivityText.trim(),
        dayIndex: 1,
      });
      setNewActivityText('');
      onRefresh();
      onToast('Activity added to itinerary.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add activity', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveDayActivity = async (dayIdx: number) => {
    if (!activeItin) return;
    const updatedDays = activeItin.days.filter((_, idx) => idx !== dayIdx).map((d, idx) => ({
      ...d,
      dayNumber: idx + 1,
    }));
    if (updatedDays.length === 0) return;
    setBusy(true);
    try {
      await api.updateItinerary(activeItin.id, { days: updatedDays });
      onRefresh();
      onToast('Itinerary day removed and cost recalculated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to remove day', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyTripAdjustments = async () => {
    if (!activeItin) return;
    setBusy(true);
    try {
      await api.updateItinerary(activeItin.id, {
        budgetInr: newBudgetInput ? Number(newBudgetInput) : undefined,
        startDate: newStartDate || undefined,
        destination: newDestination || undefined,
      });
      setNewBudgetInput('');
      setNewStartDate('');
      setNewDestination('');
      onRefresh();
      onToast('Itinerary updated and synced with budget.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update itinerary', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleShareItinerary = async () => {
    if (!activeItin) return;
    const summary = `VOYAGEAI Itinerary: ${activeItin.origin} → ${activeItin.destination} (${activeItin.daysCount} Days) · Est ₹${activeItin.totalEstimatedCostInr.toLocaleString('en-IN')}`;
    try {
      await navigator.clipboard.writeText(summary);
      onToast('Itinerary summary copied to clipboard.');
    } catch {
      onToast(summary);
    }
  };

  const handleDownloadReceipt = (b: BookingRecord) => {
    const content = [
      'VOYAGEAI — VERIFIED SIMULATED BOOKING RECEIPT',
      '==============================================',
      `Booking Reference : ${b.bookingRef}`,
      `Transaction ID    : ${b.transactionId}`,
      `Status            : ${b.status}`,
      `Service Provider  : ${b.providerName}`,
      `Item              : ${b.itemTitle}`,
      `Route/Destination : ${b.origin ? `${b.origin} -> ` : ''}${b.destination}`,
      `Dates             : ${b.checkInOrDeparture} to ${b.checkOutOrArrival}`,
      `Travellers        : ${b.travellersCount}`,
      `Final Amount      : INR ${b.amountInr.toLocaleString('en-IN')}`,
      `Refund Amount     : INR ${b.refundAmountInr.toLocaleString('en-IN')}`,
      `Cancellation Terms: ${b.cancellationPolicy}`,
      `Demo Mode Notice  : Simulated booking for hackathon demonstration`,
      `Generated At      : ${new Date().toISOString()}`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VOYAGEAI-Receipt-${b.bookingRef}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Receipt ${b.bookingRef} downloaded.`);
  };

  const confirmModify = async () => {
    if (!rescheduleTarget || busy) return;
    setBusy(true);
    try {
      const res = await api.modifyBooking(rescheduleTarget.bookingRef, {
        newCheckIn: rescheduleIn || rescheduleTarget.checkInOrDeparture,
        newCheckOut: rescheduleOut || rescheduleTarget.checkOutOrArrival,
        consentAccepted: true,
      });
      setRescheduleTarget(null);
      onRefresh();
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reschedule failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget || busy) return;
    setBusy(true);
    try {
      const res = await api.cancelBooking(cancelTarget.bookingRef, true);
      setCancelTarget(null);
      onRefresh();
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cancellation failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const mapStops = activeItin
    ? activeItin.days.flatMap((d) =>
        d.routeStops.map((rs) => ({ ...rs, subtitle: `Day ${d.dayNumber}: ${d.title}` }))
      )
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {mode === 'trips' ? 'Personalized AI Itinerary Generator' : 'Smart Booking Management'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {mode === 'trips'
              ? 'Day-wise schedules, meal suggestions, OpenStreetMap routes, and voice/inline itinerary controls.'
              : 'Verified simulated bookings with idempotency protection, receipts, rescheduling, and refunds.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => onSwitchMode('trips')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mode === 'trips'
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            My Trips ({itineraries.length})
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('bookings')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mode === 'bookings'
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            My Bookings ({bookings.length})
          </button>
        </div>
      </div>

      {mode === 'trips' && (
        <div className="space-y-6">
          {/* Quick Generator Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 grid sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Origin</label>
              <select
                value={genOrigin}
                onChange={(e) => setGenOrigin(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {destinations.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Destination</label>
              <select
                value={genDest}
                onChange={(e) => setGenDest(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {destinations.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Days</label>
              <input
                type="number"
                min={1}
                max={10}
                value={genDays}
                onChange={(e) => setGenDays(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Travellers</label>
              <input
                type="number"
                min={1}
                max={12}
                value={genTravellers}
                onChange={(e) => setGenTravellers(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Budget (₹)</label>
              <input
                type="number"
                min={2000}
                step={500}
                value={genBudget}
                onChange={(e) => setGenBudget(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Transport Mode</label>
              <select
                value={genTransportMode}
                onChange={(e) => setGenTransportMode(e.target.value as 'least_cost' | 'train' | 'flight' | 'bus')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="least_cost">Least Cost (Auto)</option>
                <option value="train">Train</option>
                <option value="flight">Aeroplane / Flight</option>
                <option value="bus">Bus</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleGenerateTrip()}
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{busy ? 'Generating...' : 'Generate Plan'}</span>
            </button>
          </div>

          {activeItin && (
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-4">
                {/* Saved Trips Selector & Toolbar */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        {activeItin.origin} → {activeItin.destination} ({activeItin.daysCount} Days)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {activeItin.startDate} to {activeItin.endDate} · {activeItin.travellersCount} travellers ·{' '}
                        {activeItin.transportSummary} · {activeItin.hotelSummary}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total With Transport</p>
                      <p className="text-lg font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                        ₹{activeItin.totalEstimatedCostInr.toLocaleString('en-IN')}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          / ₹{activeItin.budgetInr.toLocaleString('en-IN')}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Train vs Aeroplane Round-Trip Cost & Least-Cost Breakdown */}
                  {activeItin.costBreakdown && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Transport Cost Comparison (Round-Trip · {activeItin.travellersCount} Travellers) &amp; Least Cost
                        </p>
                        {activeItin.costBreakdown.savingsWithLeastCostInr > 0 && (
                          <span className="text-xs font-bold font-mono tabular-nums text-teal-700 dark:text-teal-300">
                            Least Cost Saves ₹{activeItin.costBreakdown.savingsWithLeastCostInr.toLocaleString('en-IN')} vs Aeroplane
                          </span>
                        )}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        {/* Train Card */}
                        {activeItin.costBreakdown.cheapestTrain && (
                          <div
                            className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                              activeItin.costBreakdown.selectedMode === 'train'
                                ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/30'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                  <Train className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                                  <span>Train · {activeItin.costBreakdown.cheapestTrain.provider}</span>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  ₹{activeItin.costBreakdown.cheapestTrain.oneWayPerPersonInr.toLocaleString('en-IN')}/person one-way
                                  {activeItin.costBreakdown.leastCostTransportMode === 'train'
                                    ? ' · Least Cost Option'
                                    : ''}
                                </p>
                              </div>
                              <span className="font-mono tabular-nums text-sm font-extrabold text-teal-700 dark:text-teal-300 shrink-0">
                                ₹{activeItin.costBreakdown.cheapestTrain.totalForGroupRoundTripInr.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busy || activeItin.costBreakdown.selectedMode === 'train'}
                                onClick={() => void handleSwitchTransportMode('train')}
                                className={`flex-1 py-1.5 px-2.5 text-xs font-semibold rounded-md cursor-pointer ${
                                  activeItin.costBreakdown.selectedMode === 'train'
                                    ? 'bg-teal-600 text-white cursor-default'
                                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {activeItin.costBreakdown.selectedMode === 'train'
                                  ? 'Selected · Train'
                                  : 'Use Train (Least Cost)'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handlePrepareItineraryTransportApproval(
                                    activeItin.costBreakdown!.cheapestTrain!.id
                                  )
                                }
                                className="py-1.5 px-2.5 text-xs font-semibold rounded-md bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white cursor-pointer"
                              >
                                Book (Approval)
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Aeroplane Card */}
                        {activeItin.costBreakdown.cheapestFlight && (
                          <div
                            className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                              activeItin.costBreakdown.selectedMode === 'flight'
                                ? 'border-sky-500 bg-sky-50/60 dark:bg-sky-950/30'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                  <Plane className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                  <span>Aeroplane · {activeItin.costBreakdown.cheapestFlight.provider}</span>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  ₹{activeItin.costBreakdown.cheapestFlight.oneWayPerPersonInr.toLocaleString('en-IN')}/person one-way
                                  {' · Fastest Route'}
                                </p>
                              </div>
                              <span className="font-mono tabular-nums text-sm font-extrabold text-sky-700 dark:text-sky-300 shrink-0">
                                ₹{activeItin.costBreakdown.cheapestFlight.totalForGroupRoundTripInr.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busy || activeItin.costBreakdown.selectedMode === 'flight'}
                                onClick={() => void handleSwitchTransportMode('flight')}
                                className={`flex-1 py-1.5 px-2.5 text-xs font-semibold rounded-md cursor-pointer ${
                                  activeItin.costBreakdown.selectedMode === 'flight'
                                    ? 'bg-sky-600 text-white cursor-default'
                                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {activeItin.costBreakdown.selectedMode === 'flight'
                                  ? 'Selected · Aeroplane'
                                  : 'Switch to Aeroplane'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handlePrepareItineraryTransportApproval(
                                    activeItin.costBreakdown!.cheapestFlight!.id
                                  )
                                }
                                className="py-1.5 px-2.5 text-xs font-semibold rounded-md bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white cursor-pointer"
                              >
                                Book (Approval)
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                        <span>
                          Transport: ₹{activeItin.costBreakdown.selectedTransportCostInr.toLocaleString('en-IN')} · Stay: ₹
                          {activeItin.costBreakdown.stayCostInr.toLocaleString('en-IN')} · Food &amp; Activities: ₹
                          {activeItin.costBreakdown.foodAndActivitiesCostInr.toLocaleString('en-IN')}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          Least Possible Total: ₹{activeItin.costBreakdown.leastPossibleTripCostInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    {itineraries.length > 1 && (
                      <select
                        aria-label="Switch saved itinerary"
                        value={selectedItinIndex}
                        onChange={(e) => setSelectedItinIndex(Number(e.target.value))}
                        className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {itineraries.map((it, idx) => (
                          <option key={it.id} value={idx}>
                            {it.destination} ({it.startDate})
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Export PDF / Print</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleShareItinerary()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share Summary</span>
                    </button>
                  </div>

                  {/* Modify controls */}
                  <div className="grid sm:grid-cols-4 gap-2 pt-2">
                    <input
                      type="text"
                      placeholder="Add activity (e.g. Sunset Cruise)"
                      value={newActivityText}
                      onChange={(e) => setNewActivityText(e.target.value)}
                      className="sm:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddActivity()}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Activity</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleGenerateTrip()}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerate</span>
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-4 gap-2">
                    <input
                      type="number"
                      placeholder="Modify budget ₹"
                      value={newBudgetInput}
                      onChange={(e) => setNewBudgetInput(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                    <input
                      type="date"
                      value={newStartDate}
                      onChange={(e) => setNewStartDate(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                    <select
                      value={newDestination}
                      onChange={(e) => setNewDestination(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="">Change Destination...</option>
                      {destinations.map((d) => (
                        <option key={d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleApplyTripAdjustments()}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                    >
                      Apply Changes
                    </button>
                  </div>
                </div>

                {/* Day-wise Cards */}
                <div className="space-y-3">
                  {activeItin.days.map((day, idx) => (
                    <div
                      key={day.dayNumber}
                      className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-mono text-slate-500">
                            Day {day.dayNumber} · {day.date}
                          </p>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">{day.title}</h3>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono tabular-nums text-sm font-bold text-sky-700 dark:text-sky-300">
                            ~₹{day.estimatedCostInr.toLocaleString('en-IN')}
                          </span>
                          {activeItin.days.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveDayActivity(idx)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md"
                              aria-label={`Remove day ${day.dayNumber}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                          <p className="font-semibold text-slate-900 dark:text-white mb-1">Morning</p>
                          <p className="text-slate-600 dark:text-slate-300">{day.morning}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                          <p className="font-semibold text-slate-900 dark:text-white mb-1">Afternoon</p>
                          <p className="text-slate-600 dark:text-slate-300">{day.afternoon}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                          <p className="font-semibold text-slate-900 dark:text-white mb-1">Evening</p>
                          <p className="text-slate-600 dark:text-slate-300">{day.evening}</p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                        Meals: Breakfast ({day.meals.breakfast}) · Lunch ({day.meals.lunch}) · Dinner (
                        {day.meals.dinner})
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 sticky top-20">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Itinerary Route Map
                  </h3>
                  <TravelMap stops={mapStops} heightClass="h-80" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'bookings' && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <div className="p-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">No bookings recorded yet</p>
              <p className="text-xs text-slate-500">
                Use Explore or VOYAGE AI Assistant to request explicit approval for a transport or hotel booking.
              </p>
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{b.bookingRef}</span>
                      <span>·</span>
                      <StatusLabel status={b.status} />
                      <span>·</span>
                      <span className="font-mono">TXN: {b.transactionId}</span>
                      {b.isDemo && (
                        <>
                          <span>·</span>
                          <span>Simulated Demo Booking</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{b.providerName}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {b.itemTitle} · {b.origin ? `${b.origin} → ` : ''}
                      {b.destination}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Dates: <span className="font-mono">{b.checkInOrDeparture}</span> to{' '}
                      <span className="font-mono">{b.checkOutOrArrival}</span> · {b.travellersCount} traveller(s)
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{b.cancellationPolicy}</p>
                  </div>

                  <div className="text-right space-y-1">
                    <p className="text-2xl font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                      ₹{b.amountInr.toLocaleString('en-IN')}
                    </p>
                    {b.refundAmountInr > 0 && (
                      <p className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-300">
                        Refunded: ₹{b.refundAmountInr.toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Booking Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleDownloadReceipt(b)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Receipt</span>
                  </button>

                  {b.status !== 'Cancelled' && b.status !== 'Refunded' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(b);
                          setRescheduleIn(b.checkInOrDeparture);
                          setRescheduleOut(b.checkOutOrArrival);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Reschedule / Modify</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCancelTarget(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel &amp; Refund</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Inline Reschedule Confirmation Panel */}
                {rescheduleTarget?.id === b.id && (
                  <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Approve Reschedule for {b.bookingRef} ({b.cancellationPolicy})
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        value={rescheduleIn}
                        onChange={(e) => setRescheduleIn(e.target.value)}
                        className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <input
                        type="date"
                        value={rescheduleOut}
                        onChange={(e) => setRescheduleOut(e.target.value)}
                        className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void confirmModify()}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        {busy ? 'Applying...' : 'Approve Modification'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRescheduleTarget(null)}
                        className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Cancellation Consent Panel */}
                {cancelTarget?.id === b.id && (
                  <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2">
                    <p className="text-xs font-bold text-rose-900 dark:text-rose-200">
                      Confirm Cancellation of {b.providerName} ({b.bookingRef})?
                    </p>
                    <p className="text-xs text-rose-800 dark:text-rose-300">
                      Policy: {b.cancellationPolicy}. Simulated refund will be credited immediately upon consent.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void confirmCancel()}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        {busy ? 'Processing...' : 'Explicitly Approve Cancellation'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setCancelTarget(null)}
                        className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                      >
                        Keep Booking
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
