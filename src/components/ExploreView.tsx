import { useEffect, useState } from 'react';
import {
  Bus,
  Car,
  Compass,
  Filter,
  Hotel,
  Plane,
  Search,
  Sparkles,
  Train,
} from 'lucide-react';
import type {
  ActivityOption,
  DestinationInfo,
  HotelOption,
  TransportOption,
} from '../types/travel';
import { api } from '../lib/api';
import { TravelMap } from './TravelMap';
import type { PendingBookingPreview } from './BookingApprovalModal';

interface ExploreViewProps {
  destinations: DestinationInfo[];
  initialDestination?: string;
  onRequestBookingApproval: (preview: PendingBookingPreview) => void;
  onGenerateItinerary: (origin: string, destination: string) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function ExploreView({
  destinations,
  initialDestination = 'Goa',
  onRequestBookingApproval,
  onGenerateItinerary,
  onToast,
}: ExploreViewProps) {
  const [tab, setTab] = useState<'transport' | 'stays' | 'activities' | 'compare'>('transport');
  const [origin, setOrigin] = useState('Chennai');
  const [destination, setDestination] = useState(initialDestination);
  const [mode, setMode] = useState<'all' | 'flight' | 'train' | 'bus' | 'local'>('all');
  const [sortBy, setSortBy] = useState<'price' | 'duration' | 'convenience'>('price');
  const [departureWindow, setDepartureWindow] = useState<'all' | 'morning' | 'afternoon' | 'evening' | 'night'>('all');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [familyOnly, setFamilyOnly] = useState(false);
  const [checkIn, setCheckIn] = useState('2026-12-18');
  const [checkOut, setCheckOut] = useState('2026-12-20');

  const [transports, setTransports] = useState<TransportOption[]>([]);
  const [stays, setStays] = useState<HotelOption[]>([]);
  const [activities, setActivities] = useState<ActivityOption[]>([]);
  const [compareSummary, setCompareSummary] = useState('');
  const [comparedTransport, setComparedTransport] = useState<TransportOption[]>([]);
  const [comparedStays, setComparedStays] = useState<HotelOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [preparingId, setPreparingId] = useState<string | null>(null);

  useEffect(() => {
    setDestination(initialDestination);
  }, [initialDestination]);

  const runSearch = async () => {
    setLoading(true);
    try {
      const [tRes, sRes, aRes, cmpT, cmpS] = await Promise.all([
        api.searchTransport({
          origin: origin === 'Any' ? undefined : origin,
          destination: destination === 'All' ? undefined : destination,
          mode,
          maxPriceInr: maxPrice ? Number(maxPrice) : undefined,
          departureWindow,
          sortBy,
        }),
        api.searchStays({
          destination: destination === 'All' ? undefined : destination,
          maxPricePerNightInr: maxPrice ? Number(maxPrice) : undefined,
          familyFriendly: familyOnly,
        }),
        api.searchActivities({
          destination: destination === 'All' ? undefined : destination,
          familyFriendly: familyOnly,
          maxPriceInr: maxPrice ? Number(maxPrice) : undefined,
        }),
        api.compareOptions({
          category: 'transport',
          origin: origin === 'Any' ? undefined : origin,
          destination: destination === 'All' ? 'Goa' : destination,
        }),
        api.compareOptions({
          category: 'stays',
          destination: destination === 'All' ? 'Goa' : destination,
          familyFriendly: familyOnly,
        }),
      ]);
      setTransports(tRes.results);
      setStays(sRes.results);
      setActivities(aRes.results);
      setCompareSummary(cmpT.summaryExplanation);
      setComparedTransport(cmpT.recommendations as TransportOption[]);
      setComparedStays(cmpS.recommendations as HotelOption[]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Search failed. Please retry.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch();
  }, [origin, destination, mode, sortBy, departureWindow, familyOnly]);

  const prepareBooking = async (
    itemType: 'transport' | 'hotel' | 'activity',
    itemId: string
  ) => {
    if (preparingId) return;
    setPreparingId(itemId);
    try {
      const nights = Math.max(
        1,
        Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)) || 2
      );
      const res = await api.createBooking({
        itemType,
        itemId,
        checkInOrDeparture: checkIn,
        checkOutOrArrival: checkOut,
        nights,
        travellersCount: 2,
        consentAccepted: false,
      });
      onRequestBookingApproval({
        itemType,
        itemId,
        providerName: res.approvalSummary.providerName,
        itemTitle: res.approvalSummary.itemTitle,
        amountInr: res.approvalSummary.amountInr,
        dates: res.approvalSummary.dates,
        cancellationPolicy: res.approvalSummary.cancellationPolicy,
        remainingBudgetAfterInr: res.approvalSummary.remainingBudgetAfterInr,
        requiresBudgetOverride: res.requiresBudgetOverride,
        nights,
        travellersCount: 2,
        checkInOrDeparture: checkIn,
        checkOutOrArrival: checkOut,
        idempotencyKey: `explore-${itemId}-${Date.now()}`,
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not prepare booking approval.', 'error');
    } finally {
      setPreparingId(null);
    }
  };

  const destObj = destinations.find((d) => d.name === destination);
  const mapStops = [
    ...(stays.length > 0
      ? stays.map((s) => ({
          name: s.name,
          lat: s.lat,
          lng: s.lng,
          subtitle: `₹${s.pricePerNightInr.toLocaleString('en-IN')}/night · ${s.area}`,
        }))
      : destObj
      ? [{ name: destObj.name, lat: destObj.lat, lng: destObj.lng, subtitle: destObj.tagline }]
      : []),
    ...activities.slice(0, 3).map((a) => ({
      name: a.title,
      lat: a.lat,
      lng: a.lng,
      subtitle: `${a.category} · ₹${a.priceInr}`,
    })),
  ];

  const renderModeIcon = (m: TransportOption['mode']) => {
    if (m === 'flight') return <Plane className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    if (m === 'train') return <Train className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
    if (m === 'bus') return <Bus className="w-4 h-4 text-violet-600 dark:text-violet-400" />;
    return <Car className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Smart Travel Search &amp; AI Comparison
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Unified transport, hotel, and activity discovery backed by SQLite · Simulated Demo Data clearly labeled.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onGenerateItinerary(origin === 'Any' ? 'Chennai' : origin, destination === 'All' ? 'Goa' : destination)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 rounded-lg shadow-sm cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Generate {destination === 'All' ? 'Goa' : destination} Itinerary</span>
        </button>
      </div>

      {/* Unified Search Filter Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Origin</label>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="Any">Any Origin</option>
              {destinations.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Destination
            </label>
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="All">All Destinations</option>
              {destinations.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Check-in</label>
            <input
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Check-out</label>
            <input
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Max Price (₹)
            </label>
            <input
              type="number"
              placeholder="e.g. 3000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => void runSearch()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? 'Searching...' : 'Search'}</span>
            </button>
          </div>
        </div>

        {/* Category Tabs + Secondary Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'transport', label: `Transport (${transports.length})` },
                { id: 'stays', label: `Hotels (${stays.length})` },
                { id: 'activities', label: `Activities (${activities.length})` },
                { id: 'compare', label: 'AI Smart Compare' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Filter transport mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Modes</option>
              <option value="flight">Flights</option>
              <option value="train">Trains</option>
              <option value="bus">Buses</option>
              <option value="local">Local Transport</option>
            </select>

            <select
              aria-label="Departure time window"
              value={departureWindow}
              onChange={(e) => setDepartureWindow(e.target.value as typeof departureWindow)}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">Any Time</option>
              <option value="morning">Morning (05–12)</option>
              <option value="afternoon">Afternoon (12–17)</option>
              <option value="evening">Evening (17–21)</option>
              <option value="night">Night (21–05)</option>
            </select>

            <select
              aria-label="Sort results"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="price">Sort: Lowest Price</option>
              <option value="duration">Sort: Shortest Duration</option>
              <option value="convenience">Sort: Convenience Score</option>
            </select>

            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={familyOnly}
                onChange={(e) => setFamilyOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Family Friendly Only</span>
            </label>
          </div>
        </div>
      </div>

      {/* Results + Map Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {tab === 'transport' && (
            <div className="space-y-3">
              {transports.length === 0 ? (
                <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No direct demo routes matched your exact filter combination.
                  </p>
                  <p className="text-xs text-slate-500">
                    Try setting Origin to &ldquo;Any Origin&rdquo; or clearing the Max Price filter.
                  </p>
                </div>
              ) : (
                transports.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        {renderModeIcon(t.mode)}
                        <span className="capitalize font-semibold text-slate-700 dark:text-slate-200">{t.mode}</span>
                        <span>·</span>
                        <span className="font-mono">{t.routeCode}</span>
                        <span>·</span>
                        <span>{t.travelClass}</span>
                        {t.isDemo && (
                          <>
                            <span>·</span>
                            <span>Demo Inventory</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.provider}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {t.origin} ({t.departureTime}) → {t.destination} ({t.arrivalTime}) ·{' '}
                        <span className="font-mono tabular-nums">
                          {Math.floor(t.durationMinutes / 60)}h {t.durationMinutes % 60}m
                        </span>{' '}
                        · {t.seatsAvailable} seats available
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{t.cancellationPolicy}</p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-right">
                        <p className="text-xl font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                          ₹{t.priceInr.toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-slate-500">Convenience {t.convenienceScore}/10</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void prepareBooking('transport', t.id)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Request Approval &amp; Book
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'stays' && (
            <div className="space-y-3">
              {stays.length === 0 ? (
                <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No stays matched your filter criteria.
                  </p>
                  <p className="text-xs text-slate-500">
                    Try clearing Max Price or disabling Family Friendly Only.
                  </p>
                </div>
              ) : (
                stays.map((h) => (
                  <div
                    key={h.id}
                    className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <Hotel className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        <span>{h.destination}</span>
                        <span>·</span>
                        <span>{h.area}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                          ★ {h.rating}/5
                        </span>
                        {h.familyFriendly && (
                          <>
                            <span>·</span>
                            <span className="text-teal-700 dark:text-teal-300 font-semibold">Family Friendly</span>
                          </>
                        )}
                        <span>·</span>
                        <span>Demo Data</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{h.name}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Amenities: {h.amenities.join(' · ')}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Check-in {h.checkInTime} / Check-out {h.checkOutTime} · {h.roomsAvailable} rooms left ·{' '}
                        {h.cancellationPolicy}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-right">
                        <p className="text-xl font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                          ₹{h.pricePerNightInr.toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-slate-500">per night</p>
                      </div>
                      <button
                        type="button"
                        disabled={preparingId === h.id}
                        onClick={() => void prepareBooking('hotel', h.id)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        {preparingId === h.id ? 'Preparing...' : 'Book Stay (Approval)'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'activities' && (
            <div className="grid sm:grid-cols-2 gap-4">
              {activities.length === 0 ? (
                <div className="sm:col-span-2 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No activities matched your current filters.
                  </p>
                  <p className="text-xs text-slate-500">Try selecting All Destinations or clearing Max Price.</p>
                </div>
              ) : (
                activities.map((a) => (
                  <div
                    key={a.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {a.destination} · {a.category} · {a.durationHours} hrs · ★ {a.rating} · Demo Data
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{a.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{a.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-300">
                        ₹{a.priceInr.toLocaleString('en-IN')} / person
                      </span>
                      <button
                        type="button"
                        disabled={preparingId === a.id}
                        onClick={() => void prepareBooking('activity', a.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        {preparingId === a.id ? 'Preparing...' : 'Add & Book'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'compare' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-violet-200 dark:border-violet-900/60 bg-violet-50/50 dark:bg-violet-950/20">
                <p className="text-xs font-semibold text-violet-700 dark:text-violet-300 mb-1">
                  AI Smart Comparison Summary
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200">{compareSummary}</p>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Ranked Transport Recommendations
                </h3>
                {comparedTransport.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                          {t.badges?.join(' · ') || 'Verified Option'}
                        </p>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t.provider}</h4>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-300">
                        ₹{t.priceInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{t.reason}</p>
                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={preparingId === t.id}
                        onClick={() => void prepareBooking('transport', t.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        {preparingId === t.id ? 'Preparing...' : 'Request Approval & Book'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Ranked Stay Recommendations</h3>
                {comparedStays.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                          {s.badges?.join(' · ') || 'Recommended Stay'}
                        </p>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{s.name}</h4>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-300">
                        ₹{s.pricePerNightInr.toLocaleString('en-IN')}/night
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{s.reason}</p>
                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={preparingId === s.id}
                        onClick={() => void prepareBooking('hotel', s.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        {preparingId === s.id ? 'Preparing...' : 'Book Stay (Approval)'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Interactive OpenStreetMap Column */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 sticky top-20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {destination === 'All' ? 'India' : destination} Interactive Map
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">OpenStreetMap</span>
            </div>
            <TravelMap stops={mapStops} heightClass="h-72" />
            {destObj && (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-1">
                <p className="font-semibold text-slate-900 dark:text-white">{destObj.tagline}</p>
                <p>Highlights: {destObj.highlights.join(' · ')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
