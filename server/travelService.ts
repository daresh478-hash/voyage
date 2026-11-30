import crypto from 'crypto';
import { db, DESTINATIONS } from './db';
import type {
  ActivityOption,
  BookingRecord,
  BookingStatus,
  BudgetSummary,
  ExpenseCategory,
  HotelOption,
  ItineraryCostBreakdown,
  ItineraryDay,
  ItineraryRecord,
  McpExecutionLog,
  NotificationItem,
  RecommendationBadge,
  TransportModeCostSummary,
  TransportOption,
  TravelGroup,
} from '../src/types/travel';

function normalizeCity(input?: string): string | undefined {
  if (!input) return undefined;
  const v = input.trim().toLowerCase();
  const aliases: Record<string, string> = {
    chennai: 'Chennai',
    madras: 'Chennai',
    bangalore: 'Bangalore',
    bengaluru: 'Bangalore',
    blr: 'Bangalore',
    hyderabad: 'Hyderabad',
    hyd: 'Hyderabad',
    mumbai: 'Mumbai',
    bombay: 'Mumbai',
    delhi: 'Delhi',
    'new delhi': 'Delhi',
    goa: 'Goa',
    panaji: 'Goa',
    palolem: 'Goa',
    ooty: 'Ooty',
    udhagamandalam: 'Ooty',
    kodaikanal: 'Kodaikanal',
    kodai: 'Kodaikanal',
    pondicherry: 'Pondicherry',
    puducherry: 'Pondicherry',
    pondy: 'Pondicherry',
    kerala: 'Kerala',
    kochi: 'Kerala',
    alleppey: 'Kerala',
    munnar: 'Kerala',
  };
  if (aliases[v]) return aliases[v];
  const found = DESTINATIONS.find((d) => d.name.toLowerCase() === v || v.includes(d.name.toLowerCase()));
  return found?.name || input.trim();
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function ensureRouteTransportOptions(origin?: string, destination?: string): void {
  if (!origin || !destination || origin.toLowerCase() === destination.toLowerCase()) return;

  const existingModes = db
    .prepare(
      'SELECT DISTINCT LOWER(mode) as mode FROM transport_options WHERE LOWER(origin) = LOWER(?) AND LOWER(destination) = LOWER(?)'
    )
    .all(origin, destination) as Array<{ mode: string }>;
  const modeSet = new Set(existingModes.map((m) => m.mode));
  if (modeSet.has('train') && modeSet.has('flight')) return;

  const origMeta = DESTINATIONS.find((d) => d.name.toLowerCase() === origin.toLowerCase());
  const destMeta = DESTINATIONS.find((d) => d.name.toLowerCase() === destination.toLowerCase());
  const distKm =
    origMeta && destMeta
      ? Math.max(150, haversineKm(origMeta.lat, origMeta.lng, destMeta.lat, destMeta.lng))
      : 580;

  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO transport_options (
      id, mode, provider, route_code, origin, destination, departure_time, arrival_time,
      duration_minutes, price_inr, travel_class, seats_available, convenience_score, cancellation_policy, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  if (!modeSet.has('train')) {
    const trainPrice = Math.max(320, Math.round((distKm * 1.12) / 10) * 10);
    const trainMinutes = Math.max(180, Math.round((distKm / 56) * 60));
    insertStmt.run(
      `dyn-trn-${slug(origin)}-${slug(destination)}`,
      'train',
      `Indian Railways · ${destination} Express`,
      `12${String(distKm).slice(0, 3)}`,
      origin,
      destination,
      '20:15',
      '07:30',
      trainMinutes,
      trainPrice,
      'Sleeper / 3AC',
      38,
      8.7,
      'Standard IRCTC flexible cancellation up to 24h prior',
      1
    );
  }

  if (!modeSet.has('flight')) {
    const flightPrice = Math.max(2790, Math.round((1650 + distKm * 2.45) / 10) * 10);
    const flightMinutes = Math.max(55, Math.round((distKm / 650) * 60 + 35));
    insertStmt.run(
      `dyn-flt-${slug(origin)}-${slug(destination)}`,
      'flight',
      'IndiGo',
      `6E-${String(distKm + 210).slice(0, 4)}`,
      origin,
      destination,
      '08:25',
      '10:15',
      flightMinutes,
      flightPrice,
      'Economy Saver',
      14,
      9.4,
      '₹1,450 modification fee · Free 24h lock',
      1
    );
  }
}

export function searchTransport(params: {
  origin?: string;
  destination?: string;
  mode?: 'flight' | 'train' | 'bus' | 'local' | 'all';
  maxPriceInr?: number;
  maxDurationMinutes?: number;
  departureWindow?: 'morning' | 'afternoon' | 'evening' | 'night' | 'all';
  travelClass?: string;
  sortBy?: 'price' | 'duration' | 'convenience';
}): TransportOption[] {
  const origin = normalizeCity(params.origin);
  const destination = normalizeCity(params.destination);
  ensureRouteTransportOptions(origin, destination);

  const conditions: string[] = [];
  const args: Array<string | number> = [];

  if (origin) {
    conditions.push('LOWER(origin) = LOWER(?)');
    args.push(origin);
  }
  if (destination) {
    conditions.push('LOWER(destination) = LOWER(?)');
    args.push(destination);
  }
  if (params.mode && params.mode !== 'all') {
    conditions.push('LOWER(mode) = LOWER(?)');
    args.push(params.mode);
  }
  if (params.maxPriceInr && params.maxPriceInr > 0) {
    conditions.push('price_inr <= ?');
    args.push(params.maxPriceInr);
  }
  if (params.maxDurationMinutes && params.maxDurationMinutes > 0) {
    conditions.push('duration_minutes <= ?');
    args.push(params.maxDurationMinutes);
  }
  if (params.travelClass) {
    conditions.push('LOWER(travel_class) LIKE LOWER(?)');
    args.push(`%${params.travelClass}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderBy = 'ORDER BY price_inr ASC';
  if (params.sortBy === 'duration') orderBy = 'ORDER BY duration_minutes ASC';
  if (params.sortBy === 'convenience') orderBy = 'ORDER BY convenience_score DESC';

  const rows = db
    .prepare(`SELECT * FROM transport_options ${whereClause} ${orderBy}`)
    .all(...args) as Array<{
    id: string;
    mode: TransportOption['mode'];
    provider: string;
    route_code: string;
    origin: string;
    destination: string;
    departure_time: string;
    arrival_time: string;
    duration_minutes: number;
    price_inr: number;
    travel_class: string;
    seats_available: number;
    convenience_score: number;
    cancellation_policy: string;
    is_demo: number;
  }>;

  let mapped: TransportOption[] = rows.map((r) => ({
    id: r.id,
    mode: r.mode,
    provider: r.provider,
    routeCode: r.route_code,
    origin: r.origin,
    destination: r.destination,
    departureTime: r.departure_time,
    arrivalTime: r.arrival_time,
    durationMinutes: r.duration_minutes,
    priceInr: r.price_inr,
    travelClass: r.travel_class,
    seatsAvailable: r.seats_available,
    convenienceScore: r.convenience_score,
    cancellationPolicy: r.cancellation_policy,
    isDemo: Boolean(r.is_demo),
  }));

  if (params.departureWindow && params.departureWindow !== 'all') {
    mapped = mapped.filter((item) => {
      const hour = Number(item.departureTime.split(':')[0]);
      if (params.departureWindow === 'morning') return hour >= 5 && hour < 12;
      if (params.departureWindow === 'afternoon') return hour >= 12 && hour < 17;
      if (params.departureWindow === 'evening') return hour >= 17 && hour < 21;
      return hour >= 21 || hour < 5;
    });
  }

  return mapped;
}

export function searchStays(params: {
  destination?: string;
  maxPricePerNightInr?: number;
  familyFriendly?: boolean;
  minRating?: number;
  amenity?: string;
}): HotelOption[] {
  const destination = normalizeCity(params.destination);
  const conditions: string[] = [];
  const args: Array<string | number> = [];

  if (destination) {
    conditions.push('LOWER(destination) = LOWER(?)');
    args.push(destination);
  }
  if (params.maxPricePerNightInr && params.maxPricePerNightInr > 0) {
    conditions.push('price_per_night_inr <= ?');
    args.push(params.maxPricePerNightInr);
  }
  if (params.familyFriendly) {
    conditions.push('family_friendly = 1');
  }
  if (params.minRating && params.minRating > 0) {
    conditions.push('rating >= ?');
    args.push(params.minRating);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM hotels ${whereClause} ORDER BY rating DESC, price_per_night_inr ASC`)
    .all(...args) as Array<{
    id: string;
    name: string;
    destination: string;
    area: string;
    lat: number;
    lng: number;
    price_per_night_inr: number;
    rating: number;
    amenities_json: string;
    rooms_available: number;
    family_friendly: number;
    cancellation_policy: string;
    check_in_time: string;
    check_out_time: string;
    is_demo: number;
  }>;

  let stays: HotelOption[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    destination: r.destination,
    area: r.area,
    lat: r.lat,
    lng: r.lng,
    pricePerNightInr: r.price_per_night_inr,
    rating: r.rating,
    amenities: JSON.parse(r.amenities_json) as string[],
    roomsAvailable: r.rooms_available,
    familyFriendly: Boolean(r.family_friendly),
    cancellationPolicy: r.cancellation_policy,
    checkInTime: r.check_in_time,
    checkOutTime: r.check_out_time,
    isDemo: Boolean(r.is_demo),
  }));

  if (params.amenity) {
    const q = params.amenity.toLowerCase();
    stays = stays.filter((s) => s.amenities.some((a) => a.toLowerCase().includes(q)));
  }

  return stays;
}

export function searchActivities(params: {
  destination?: string;
  category?: string;
  familyFriendly?: boolean;
  maxPriceInr?: number;
}): ActivityOption[] {
  const destination = normalizeCity(params.destination);
  const conditions: string[] = [];
  const args: Array<string | number> = [];

  if (destination) {
    conditions.push('LOWER(destination) = LOWER(?)');
    args.push(destination);
  }
  if (params.category && params.category !== 'All') {
    conditions.push('LOWER(category) = LOWER(?)');
    args.push(params.category);
  }
  if (params.familyFriendly) {
    conditions.push('family_friendly = 1');
  }
  if (params.maxPriceInr && params.maxPriceInr > 0) {
    conditions.push('price_inr <= ?');
    args.push(params.maxPriceInr);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM activities ${whereClause} ORDER BY rating DESC, price_inr ASC`)
    .all(...args) as Array<{
    id: string;
    title: string;
    destination: string;
    category: ActivityOption['category'];
    duration_hours: number;
    price_inr: number;
    lat: number;
    lng: number;
    family_friendly: number;
    rating: number;
    description: string;
    is_demo: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    destination: r.destination,
    category: r.category,
    durationHours: r.duration_hours,
    priceInr: r.price_inr,
    lat: r.lat,
    lng: r.lng,
    familyFriendly: Boolean(r.family_friendly),
    rating: r.rating,
    description: r.description,
    isDemo: Boolean(r.is_demo),
  }));
}

export function compareOptions(params: {
  category: 'transport' | 'stays';
  origin?: string;
  destination: string;
  budgetInr?: number;
  familyFriendly?: boolean;
  preferFastest?: boolean;
}): {
  category: 'transport' | 'stays';
  summaryExplanation: string;
  recommendations: Array<TransportOption | HotelOption>;
} {
  const destination = normalizeCity(params.destination) || 'Goa';
  const origin = normalizeCity(params.origin);

  if (params.category === 'transport') {
    const items = searchTransport({ origin, destination });
    if (items.length === 0) {
      return {
        category: 'transport',
        summaryExplanation: `No direct demo routes found between ${origin || 'your city'} and ${destination}.`,
        recommendations: [],
      };
    }

    const minPrice = Math.min(...items.map((i) => i.priceInr));
    const minDuration = Math.min(...items.map((i) => i.durationMinutes));

    const scored = items.map((item) => {
      const badges: RecommendationBadge[] = [];
      const reasons: string[] = [];

      if (item.priceInr === minPrice) {
        badges.push('Lowest Price');
        reasons.push(`lowest fare at ₹${item.priceInr.toLocaleString('en-IN')}`);
      }
      if (item.durationMinutes === minDuration) {
        badges.push('Fastest Route');
        reasons.push(`quickest transit at ${Math.floor(item.durationMinutes / 60)}h ${item.durationMinutes % 60}m`);
      }

      const valueScore =
        item.convenienceScore * 12 -
        (item.priceInr / Math.max(minPrice, 1)) * 10 -
        (item.durationMinutes / Math.max(minDuration, 1)) * 6;

      if (params.budgetInr && item.priceInr <= params.budgetInr * 0.35) {
        badges.push('Budget Friendly');
        reasons.push('fits comfortably within your overall trip budget');
      }

      return { item, badges, reasons, valueScore };
    });

    scored.sort((a, b) => b.valueScore - a.valueScore);
    if (scored[0]) {
      if (!scored[0].badges.includes('Best Value')) scored[0].badges.unshift('Best Value');
      scored[0].badges.push('AI Recommended');
      scored[0].reasons.unshift(
        `highest balance of convenience (${scored[0].item.convenienceScore}/10), seat availability (${scored[0].item.seatsAvailable} seats), and flexible cancellation`
      );
    }

    const recommendations = scored.map((s) => ({
      ...s.item,
      badges: Array.from(new Set(s.badges)),
      reason: `Selected because it offers ${s.reasons.join(' and ')}.`,
    }));

    return {
      category: 'transport',
      summaryExplanation: `Compared ${recommendations.length} options to ${destination} across total fare, travel time, seat availability, and cancellation terms.`,
      recommendations,
    };
  }

  const stays = searchStays({ destination, familyFriendly: params.familyFriendly });
  if (stays.length === 0) {
    return {
      category: 'stays',
      summaryExplanation: `No demo stays matched your filters in ${destination}.`,
      recommendations: [],
    };
  }

  const minNightly = Math.min(...stays.map((s) => s.pricePerNightInr));
  const scoredStays = stays.map((stay) => {
    const badges: RecommendationBadge[] = [];
    const reasons: string[] = [];

    if (stay.pricePerNightInr === minNightly) {
      badges.push('Lowest Price');
      badges.push('Budget Friendly');
      reasons.push(`most affordable nightly rate at ₹${stay.pricePerNightInr.toLocaleString('en-IN')}`);
    }
    if (stay.familyFriendly) {
      badges.push('Family Friendly');
      reasons.push('verified family-safe rooms and accessible amenities');
    }
    const score = stay.rating * 20 - stay.pricePerNightInr / 400 + (stay.familyFriendly ? 8 : 0);
    return { stay, badges, reasons, score };
  });

  scoredStays.sort((a, b) => b.score - a.score);
  if (scoredStays[0]) {
    scoredStays[0].badges.unshift('Best Value');
    scoredStays[0].badges.push('AI Recommended');
    scoredStays[0].reasons.unshift(
      `top guest rating (${scoredStays[0].stay.rating}/5) in ${scoredStays[0].stay.area} with ${scoredStays[0].stay.cancellationPolicy.toLowerCase()}`
    );
  }

  const recommendations = scoredStays.map((s) => ({
    ...s.stay,
    badges: Array.from(new Set(s.badges)),
    reason: `Recommended for ${s.reasons.join(' plus ')}.`,
  }));

  return {
    category: 'stays',
    summaryExplanation: `Evaluated ${recommendations.length} stays in ${destination} by nightly rate, family suitability, rating, and cancellation flexibility.`,
    recommendations,
  };
}

function addDaysIso(startIso: string, offset: number): string {
  const date = new Date(startIso);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date('2026-12-18');
    fallback.setDate(fallback.getDate() + offset);
    return fallback.toISOString().slice(0, 10);
  }
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function toModeCostSummary(
  option: TransportOption | undefined,
  travellersCount: number
): TransportModeCostSummary | null {
  if (!option) return null;
  return {
    id: option.id,
    provider: option.provider,
    routeCode: option.routeCode,
    oneWayPerPersonInr: option.priceInr,
    totalForGroupRoundTripInr: option.priceInr * 2 * travellersCount,
    durationMinutes: option.durationMinutes,
  };
}

function formatModeLabel(mode: 'train' | 'flight' | 'bus' | 'local'): string {
  if (mode === 'flight') return 'Aeroplane';
  if (mode === 'train') return 'Train';
  if (mode === 'bus') return 'Bus';
  return 'Local Transit';
}

function buildCostBreakdown(params: {
  origin: string;
  destination: string;
  travellersCount: number;
  stayCostInr: number;
  foodAndActivitiesCostInr: number;
  preferredTransportMode?: 'least_cost' | 'train' | 'flight' | 'bus';
}): {
  costBreakdown: ItineraryCostBreakdown;
  selectedOption: TransportOption | undefined;
} {
  const allRoutes = searchTransport({
    origin: params.origin,
    destination: params.destination,
    sortBy: 'price',
  });

  const trainOpt = allRoutes.find((r) => r.mode === 'train');
  const flightOpt = allRoutes.find((r) => r.mode === 'flight');
  const busOpt = allRoutes.find((r) => r.mode === 'bus');

  const cheapestTrain = toModeCostSummary(trainOpt, params.travellersCount);
  const cheapestFlight = toModeCostSummary(flightOpt, params.travellersCount);
  const cheapestBus = toModeCostSummary(busOpt, params.travellersCount);

  const candidates: Array<{
    mode: 'train' | 'flight' | 'bus';
    option: TransportOption;
    cost: number;
  }> = [];
  if (trainOpt && cheapestTrain) {
    candidates.push({ mode: 'train', option: trainOpt, cost: cheapestTrain.totalForGroupRoundTripInr });
  }
  if (busOpt && cheapestBus) {
    candidates.push({ mode: 'bus', option: busOpt, cost: cheapestBus.totalForGroupRoundTripInr });
  }
  if (flightOpt && cheapestFlight) {
    candidates.push({ mode: 'flight', option: flightOpt, cost: cheapestFlight.totalForGroupRoundTripInr });
  }
  candidates.sort((a, b) => a.cost - b.cost);

  const leastCandidate = candidates[0];
  const leastCostTransportMode: 'train' | 'flight' | 'bus' = leastCandidate?.mode || 'train';
  const leastCostTransportInr = leastCandidate?.cost ?? 1200 * 2 * params.travellersCount;

  let chosen = leastCandidate;
  if (params.preferredTransportMode && params.preferredTransportMode !== 'least_cost') {
    const requested = candidates.find((c) => c.mode === params.preferredTransportMode);
    if (requested) chosen = requested;
  }

  const selectedMode: 'train' | 'flight' | 'bus' = chosen?.mode || leastCostTransportMode;
  const selectedTransportCostInr = chosen?.cost ?? leastCostTransportInr;
  const leastPossibleTripCostInr = leastCostTransportInr + params.stayCostInr + params.foodAndActivitiesCostInr;
  const flightTripTotalInr = cheapestFlight
    ? cheapestFlight.totalForGroupRoundTripInr + params.stayCostInr + params.foodAndActivitiesCostInr
    : null;
  const savingsWithLeastCostInr =
    flightTripTotalInr !== null ? Math.max(0, flightTripTotalInr - leastPossibleTripCostInr) : 0;

  return {
    selectedOption: chosen?.option,
    costBreakdown: {
      selectedMode,
      roundTripMultiplier: 2,
      cheapestTrain,
      cheapestFlight,
      cheapestBus,
      leastCostTransportMode,
      leastCostTransportInr,
      selectedTransportCostInr,
      stayCostInr: params.stayCostInr,
      foodAndActivitiesCostInr: params.foodAndActivitiesCostInr,
      leastPossibleTripCostInr,
      flightTripTotalInr,
      savingsWithLeastCostInr,
    },
  };
}

export function createItinerary(params: {
  userId: string;
  origin?: string;
  destination: string;
  startDate?: string;
  daysCount?: number;
  travellersCount?: number;
  budgetInr?: number;
  familyFriendly?: boolean;
  preferredTransportMode?: 'least_cost' | 'train' | 'flight' | 'bus';
  tripId?: string;
}): ItineraryRecord {
  const destination = normalizeCity(params.destination) || 'Goa';
  const origin = normalizeCity(params.origin) || 'Chennai';
  const daysCount = Math.max(1, Math.min(10, params.daysCount || 3));
  const travellersCount = Math.max(1, Math.min(20, params.travellersCount || 2));
  const startDate = params.startDate || '2026-12-18';
  const endDate = addDaysIso(startDate, daysCount - 1);
  const preferredTransportMode = params.preferredTransportMode || 'least_cost';

  const destMeta = DESTINATIONS.find((d) => d.name.toLowerCase() === destination.toLowerCase()) || DESTINATIONS[0];
  const stayRecs = compareOptions({ category: 'stays', destination, familyFriendly: params.familyFriendly }).recommendations as HotelOption[];
  const activities = searchActivities({ destination });

  // When optimizing for least cost, pick the lowest-priced qualifying stay
  const rawStays = searchStays({ destination, familyFriendly: params.familyFriendly });
  const sortedByPriceStays = [...rawStays].sort((a, b) => a.pricePerNightInr - b.pricePerNightInr);
  const bestHotel =
    preferredTransportMode === 'least_cost'
      ? sortedByPriceStays[0] || stayRecs[0]
      : stayRecs[0] || sortedByPriceStays[0];

  const budgetInr = params.budgetInr || Math.max(8000, daysCount * destMeta.avgDailyCostInr * Math.min(travellersCount, 2));
  const nights = Math.max(1, daysCount - 1);
  const stayCostInr = (bestHotel?.pricePerNightInr || 1800) * nights;
  const foodPerDay = 450 * Math.min(travellersCount, 2);
  const activitySlice = Math.round(activities.slice(0, 2).reduce((sum, a) => sum + a.priceInr, 0) * Math.min(travellersCount, 2) * 0.5);
  const foodAndActivitiesCostInr = daysCount * foodPerDay + Math.max(400, activitySlice);

  const { costBreakdown, selectedOption: bestTransport } = buildCostBreakdown({
    origin,
    destination,
    travellersCount,
    stayCostInr,
    foodAndActivitiesCostInr,
    preferredTransportMode,
  });

  const selectedTotalInr =
    costBreakdown.selectedTransportCostInr + costBreakdown.stayCostInr + costBreakdown.foodAndActivitiesCostInr;
  const selectedModeLabel = formatModeLabel(costBreakdown.selectedMode);

  const days: ItineraryDay[] = [];
  let runningDayCost = 0;
  for (let i = 0; i < daysCount; i++) {
    const dayDate = addDaysIso(startDate, i);
    const act = activities[i % Math.max(activities.length, 1)];
    const isFirst = i === 0;
    const isLast = i === daysCount - 1;

    const morning = isFirst
      ? `Depart ${origin} via ${selectedModeLabel}: ${bestTransport ? `${bestTransport.provider} (${bestTransport.departureTime}, ₹${bestTransport.priceInr.toLocaleString('en-IN')}/person one-way)` : 'express transit'} and check in at ${bestHotel?.name || `${destination} Comfort Stay`}.`
      : isLast
      ? `Leisurely breakfast, souvenir shopping at local markets, and check-out by ${bestHotel?.checkOutTime || '11:00'}.`
      : `Explore ${act ? act.title : destMeta.highlights[i % destMeta.highlights.length]} (${act?.durationHours || 2.5} hrs).`;

    const afternoon = isFirst
      ? `Regional welcome lunch followed by an easy orientation walk around ${bestHotel?.area || destination}.`
      : isLast
      ? `Board return ${selectedModeLabel} (${bestTransport?.provider || 'express'}) back to ${origin} (round-trip group transport total ₹${costBreakdown.selectedTransportCostInr.toLocaleString('en-IN')}).`
      : `Local cuisine lunch and scenic exploration of ${destMeta.highlights[(i + 1) % destMeta.highlights.length]}.`;

    const evening = isLast
      ? `Arrive back in ${origin} with synced transport, stay, and meal expense summary.`
      : `Sunset viewpoint, waterfront promenade stroll, and dinner.`;

    let dayCost: number;
    if (isLast) {
      dayCost = Math.max(500, selectedTotalInr - runningDayCost);
    } else {
      const transportShare = isFirst ? Math.round(costBreakdown.selectedTransportCostInr * 0.5) : 0;
      const stayShare = Math.round(costBreakdown.stayCostInr / Math.max(1, daysCount - 1));
      const dailyFoodActShare = Math.round(costBreakdown.foodAndActivitiesCostInr / daysCount);
      dayCost = transportShare + stayShare + dailyFoodActShare;
      runningDayCost += dayCost;
    }

    days.push({
      dayNumber: i + 1,
      date: dayDate,
      title: isFirst
        ? `Arrival in ${destination} (${selectedModeLabel}) & Local Orientation`
        : isLast
        ? `Morning Highlights & Return to ${origin} (${selectedModeLabel})`
        : act?.title || `${destination} Discovery Day ${i + 1}`,
      morning,
      afternoon,
      evening,
      meals: {
        breakfast: isFirst ? 'Transit coffee & regional tiffin' : 'Hotel complimentary breakfast',
        lunch: `${destination} signature local thali / coastal kitchen`,
        dinner: `Evening bazaar & family dining near ${bestHotel?.area || destination}`,
      },
      estimatedCostInr: dayCost,
      routeStops: [
        {
          name: act?.title || destMeta.name,
          lat: act?.lat || bestHotel?.lat || destMeta.lat,
          lng: act?.lng || bestHotel?.lng || destMeta.lng,
        },
      ],
    });
  }

  const totalEstimatedCostInr = days.reduce((sum, d) => sum + d.estimatedCostInr, 0);
  const now = new Date().toISOString();
  const tripId = params.tripId || `trip-${crypto.randomBytes(4).toString('hex')}`;
  const itineraryId = `itin-${crypto.randomBytes(4).toString('hex')}`;

  const existingTrip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(tripId, params.userId);
  if (!existingTrip) {
    db.prepare(`
      INSERT INTO trips (id, user_id, title, origin, destination, start_date, end_date, travellers_count, budget_inr, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      tripId,
      params.userId,
      `${destination} ${daysCount}-Day Journey`,
      origin,
      destination,
      startDate,
      endDate,
      travellersCount,
      budgetInr,
      'active',
      now
    );

    const transportEst = costBreakdown.selectedTransportCostInr;
    const stayEst = costBreakdown.stayCostInr;
    const foodEst = Math.round(costBreakdown.foodAndActivitiesCostInr * 0.6);
    const actEst = Math.max(0, costBreakdown.foodAndActivitiesCostInr - foodEst);
    const insertExp = db.prepare(`
      INSERT INTO expenses (id, trip_id, user_id, booking_id, category, description, amount_inr, status, expense_date, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertExp.run(
      `exp-${crypto.randomBytes(4).toString('hex')}`,
      tripId,
      params.userId,
      null,
      'Transport',
      `${origin} ↔ ${destination} ${selectedModeLabel} Round-Trip (${travellersCount} pax)`,
      transportEst,
      'estimated',
      startDate,
      now
    );
    insertExp.run(
      `exp-${crypto.randomBytes(4).toString('hex')}`,
      tripId,
      params.userId,
      null,
      'Accommodation',
      `${bestHotel?.name || destination} (${nights} nights)`,
      stayEst,
      'estimated',
      startDate,
      now
    );
    insertExp.run(
      `exp-${crypto.randomBytes(4).toString('hex')}`,
      tripId,
      params.userId,
      null,
      'Food',
      `Local meals for ${daysCount} days`,
      foodEst,
      'estimated',
      startDate,
      now
    );
    insertExp.run(
      `exp-${crypto.randomBytes(4).toString('hex')}`,
      tripId,
      params.userId,
      null,
      'Activities',
      `Curated ${destination} experiences`,
      actEst,
      'estimated',
      startDate,
      now
    );
  }

  const isLeastTag = costBreakdown.selectedMode === costBreakdown.leastCostTransportMode ? ' · Least Cost' : '';
  const transportSummary = bestTransport
    ? `${bestTransport.provider} (${selectedModeLabel}${isLeastTag}) · ₹${bestTransport.priceInr.toLocaleString('en-IN')}/person one-way (₹${costBreakdown.selectedTransportCostInr.toLocaleString('en-IN')} round-trip)`
    : `${origin} ↔ ${destination} ${selectedModeLabel} · ₹${costBreakdown.selectedTransportCostInr.toLocaleString('en-IN')} round-trip`;
  const hotelSummary = bestHotel
    ? `${bestHotel.name} (${bestHotel.area}) · ₹${bestHotel.pricePerNightInr.toLocaleString('en-IN')}/night`
    : `${destination} Boutique Stay`;

  db.prepare(`
    INSERT INTO itineraries (
      id, trip_id, user_id, origin, destination, start_date, end_date,
      days_count, travellers_count, budget_inr, total_estimated_cost_inr,
      transport_summary, hotel_summary, cost_breakdown_json, days_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    itineraryId,
    tripId,
    params.userId,
    origin,
    destination,
    startDate,
    endDate,
    daysCount,
    travellersCount,
    budgetInr,
    totalEstimatedCostInr,
    transportSummary,
    hotelSummary,
    JSON.stringify(costBreakdown),
    JSON.stringify(days),
    now,
    now
  );

  return {
    id: itineraryId,
    tripId,
    userId: params.userId,
    origin,
    destination,
    startDate,
    endDate,
    daysCount,
    travellersCount,
    budgetInr,
    totalEstimatedCostInr,
    transportSummary,
    hotelSummary,
    costBreakdown,
    days,
    createdAt: now,
    updatedAt: now,
  };
}

export function listItineraries(userId: string): ItineraryRecord[] {
  const rows = db
    .prepare('SELECT * FROM itineraries WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as Array<{
    id: string;
    trip_id: string;
    user_id: string;
    origin: string;
    destination: string;
    start_date: string;
    end_date: string;
    days_count: number;
    travellers_count: number;
    budget_inr: number;
    total_estimated_cost_inr: number;
    transport_summary: string;
    hotel_summary: string;
    cost_breakdown_json?: string;
    days_json: string;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => {
    let costBreakdown: ItineraryCostBreakdown | undefined;
    try {
      const parsed = r.cost_breakdown_json ? (JSON.parse(r.cost_breakdown_json) as Partial<ItineraryCostBreakdown>) : {};
      if (parsed && typeof parsed.selectedTransportCostInr === 'number') {
        costBreakdown = parsed as ItineraryCostBreakdown;
      }
    } catch {
      costBreakdown = undefined;
    }

    if (!costBreakdown) {
      const nights = Math.max(1, r.days_count - 1);
      const stays = searchStays({ destination: r.destination });
      const stayNightly = stays[0]?.pricePerNightInr || 1800;
      costBreakdown = buildCostBreakdown({
        origin: r.origin,
        destination: r.destination,
        travellersCount: r.travellers_count,
        stayCostInr: stayNightly * nights,
        foodAndActivitiesCostInr: Math.max(1200, r.days_count * 600),
        preferredTransportMode: 'least_cost',
      }).costBreakdown;
    }

    return {
      id: r.id,
      tripId: r.trip_id,
      userId: r.user_id,
      origin: r.origin,
      destination: r.destination,
      startDate: r.start_date,
      endDate: r.end_date,
      daysCount: r.days_count,
      travellersCount: r.travellers_count,
      budgetInr: r.budget_inr,
      totalEstimatedCostInr: r.total_estimated_cost_inr,
      transportSummary: r.transport_summary,
      hotelSummary: r.hotel_summary,
      costBreakdown,
      days: JSON.parse(r.days_json) as ItineraryDay[],
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

export function updateItinerary(
  userId: string,
  itineraryId: string,
  updates: {
    days?: ItineraryDay[];
    budgetInr?: number;
    startDate?: string;
    destination?: string;
    addActivityTitle?: string;
    dayIndex?: number;
    transportMode?: 'train' | 'flight' | 'bus';
  }
): ItineraryRecord | null {
  const current = db
    .prepare('SELECT * FROM itineraries WHERE id = ? AND user_id = ?')
    .get(itineraryId, userId) as
    | {
        id: string;
        trip_id: string;
        user_id: string;
        origin: string;
        destination: string;
        start_date: string;
        end_date: string;
        days_count: number;
        travellers_count: number;
        budget_inr: number;
        total_estimated_cost_inr: number;
        transport_summary: string;
        hotel_summary: string;
        cost_breakdown_json?: string;
        days_json: string;
        created_at: string;
      }
    | undefined;

  if (!current) return null;

  if (updates.destination && normalizeCity(updates.destination) !== current.destination) {
    return createItinerary({
      userId,
      origin: current.origin,
      destination: updates.destination,
      startDate: updates.startDate || current.start_date,
      daysCount: current.days_count,
      travellersCount: current.travellers_count,
      budgetInr: updates.budgetInr || current.budget_inr,
      preferredTransportMode: updates.transportMode || 'least_cost',
      tripId: current.trip_id,
    });
  }

  let days = updates.days || (JSON.parse(current.days_json) as ItineraryDay[]);
  const startDate = updates.startDate || current.start_date;
  let transportSummary = current.transport_summary;

  let existingBreakdown: ItineraryCostBreakdown | undefined;
  try {
    const parsed = current.cost_breakdown_json
      ? (JSON.parse(current.cost_breakdown_json) as Partial<ItineraryCostBreakdown>)
      : {};
    if (parsed && typeof parsed.stayCostInr === 'number') {
      existingBreakdown = parsed as ItineraryCostBreakdown;
    }
  } catch {
    existingBreakdown = undefined;
  }

  if (updates.startDate) {
    days = days.map((d, idx) => ({ ...d, date: addDaysIso(startDate, idx) }));
  }

  if (updates.addActivityTitle) {
    const targetIdx = Math.max(0, Math.min(days.length - 1, updates.dayIndex ?? 1));
    days[targetIdx] = {
      ...days[targetIdx],
      afternoon: `${days[targetIdx].afternoon} · Added: ${updates.addActivityTitle}`,
      estimatedCostInr: days[targetIdx].estimatedCostInr + 450,
    };
    if (existingBreakdown) {
      existingBreakdown = {
        ...existingBreakdown,
        foodAndActivitiesCostInr: existingBreakdown.foodAndActivitiesCostInr + 450,
        leastPossibleTripCostInr: existingBreakdown.leastPossibleTripCostInr + 450,
        flightTripTotalInr:
          existingBreakdown.flightTripTotalInr !== null ? existingBreakdown.flightTripTotalInr + 450 : null,
      };
    }
  }

  if (updates.transportMode) {
    const nights = Math.max(1, days.length - 1);
    const stayCostInr = existingBreakdown?.stayCostInr ?? nights * 1650;
    const foodAndActivitiesCostInr =
      existingBreakdown?.foodAndActivitiesCostInr ?? Math.max(1200, days.length * 600);

    const rebuilt = buildCostBreakdown({
      origin: current.origin,
      destination: current.destination,
      travellersCount: current.travellers_count,
      stayCostInr,
      foodAndActivitiesCostInr,
      preferredTransportMode: updates.transportMode,
    });
    existingBreakdown = rebuilt.costBreakdown;
    const chosenOpt = rebuilt.selectedOption;
    const modeLabel = formatModeLabel(existingBreakdown.selectedMode);
    const isLeastTag =
      existingBreakdown.selectedMode === existingBreakdown.leastCostTransportMode ? ' · Least Cost' : '';

    transportSummary = chosenOpt
      ? `${chosenOpt.provider} (${modeLabel}${isLeastTag}) · ₹${chosenOpt.priceInr.toLocaleString('en-IN')}/person one-way (₹${existingBreakdown.selectedTransportCostInr.toLocaleString('en-IN')} round-trip)`
      : `${current.origin} ↔ ${current.destination} ${modeLabel} · ₹${existingBreakdown.selectedTransportCostInr.toLocaleString('en-IN')} round-trip`;

    const newTotal =
      existingBreakdown.selectedTransportCostInr +
      existingBreakdown.stayCostInr +
      existingBreakdown.foodAndActivitiesCostInr;

    if (days.length > 0 && chosenOpt) {
      days[0] = {
        ...days[0],
        title: `Arrival in ${current.destination} (${modeLabel}) & Local Orientation`,
        morning: `Depart ${current.origin} via ${modeLabel}: ${chosenOpt.provider} (${chosenOpt.departureTime}, ₹${chosenOpt.priceInr.toLocaleString('en-IN')}/person one-way).`,
      };
      const lastIdx = days.length - 1;
      days[lastIdx] = {
        ...days[lastIdx],
        title: lastIdx === 0 ? days[0].title : `Morning Highlights & Return to ${current.origin} (${modeLabel})`,
        afternoon: `Board return ${modeLabel} (${chosenOpt.provider}) back to ${current.origin} (round-trip group transport total ₹${existingBreakdown.selectedTransportCostInr.toLocaleString('en-IN')}).`,
      };
    }

    // Rebalance daily estimated costs so the sum matches the updated transport + stay + food total
    let assigned = 0;
    days = days.map((d, idx) => {
      if (idx === days.length - 1) {
        return { ...d, estimatedCostInr: Math.max(500, newTotal - assigned) };
      }
      const share = Math.round(newTotal / days.length);
      assigned += share;
      return { ...d, estimatedCostInr: share };
    });

    // Keep unbooked Transport expense row aligned for Budget Tracker
    db.prepare(`
      UPDATE expenses
      SET amount_inr = ?, description = ?
      WHERE trip_id = ? AND user_id = ? AND category = 'Transport' AND booking_id IS NULL
    `).run(
      existingBreakdown.selectedTransportCostInr,
      `${current.origin} ↔ ${current.destination} ${modeLabel} Round-Trip (${current.travellers_count} pax)`,
      current.trip_id,
      userId
    );
  }

  const endDate = addDaysIso(startDate, Math.max(0, days.length - 1));
  const budgetInr = updates.budgetInr ?? current.budget_inr;
  const totalEstimatedCostInr = days.reduce((s, d) => s + d.estimatedCostInr, 0);
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE itineraries
    SET start_date = ?, end_date = ?, days_count = ?, budget_inr = ?, total_estimated_cost_inr = ?, transport_summary = ?, cost_breakdown_json = ?, days_json = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    startDate,
    endDate,
    days.length,
    budgetInr,
    totalEstimatedCostInr,
    transportSummary,
    JSON.stringify(existingBreakdown || {}),
    JSON.stringify(days),
    now,
    itineraryId,
    userId
  );

  db.prepare('UPDATE trips SET budget_inr = ?, start_date = ?, end_date = ? WHERE id = ? AND user_id = ?').run(
    budgetInr,
    startDate,
    endDate,
    current.trip_id,
    userId
  );

  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, message, is_read, is_simulated, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `ntf-${crypto.randomBytes(4).toString('hex')}`,
    userId,
    'itinerary_change',
    `Itinerary Updated · ${current.destination}`,
    `Updated schedule (${startDate} to ${endDate}), transport plan, and budget target ₹${budgetInr.toLocaleString('en-IN')}.`,
    0,
    1,
    now
  );

  return listItineraries(userId).find((i) => i.id === itineraryId) || null;
}

export function getBudgetSummary(userId: string, tripId?: string): BudgetSummary {
  const trip = (tripId
    ? db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(tripId, userId)
    : db.prepare('SELECT * FROM trips WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(userId)) as
    | {
        id: string;
        title: string;
        budget_inr: number;
      }
    | undefined;

  if (!trip) {
    return {
      tripId: 'none',
      tripTitle: 'No Active Trip',
      totalAllocatedInr: 15000,
      estimatedExpensesInr: 0,
      confirmedExpensesInr: 0,
      pendingPaymentsInr: 0,
      refundAmountsInr: 0,
      remainingBudgetInr: 15000,
      overspendingAlert: false,
      overspendAmountInr: 0,
      categoryBreakdown: [],
      dailyTimeline: [],
      aiSavingsSuggestions: ['Create a trip or speak to VOYAGEAI to track live category budgets.'],
    };
  }

  const expenses = db
    .prepare('SELECT * FROM expenses WHERE trip_id = ? AND user_id = ? ORDER BY expense_date ASC')
    .all(trip.id, userId) as Array<{
    category: ExpenseCategory;
    amount_inr: number;
    status: string;
    expense_date: string;
    description: string;
  }>;

  let estimatedExpensesInr = 0;
  let confirmedExpensesInr = 0;
  let pendingPaymentsInr = 0;
  let refundAmountsInr = 0;

  const categoryTotals = new Map<ExpenseCategory, number>([
    ['Transport', 0],
    ['Accommodation', 0],
    ['Food', 0],
    ['Activities', 0],
    ['Local transportation', 0],
    ['Miscellaneous', 0],
  ]);

  const timelineMap = new Map<string, number>();

  for (const exp of expenses) {
    if (exp.status === 'refunded') {
      refundAmountsInr += exp.amount_inr;
      continue;
    }
    if (exp.status === 'confirmed') confirmedExpensesInr += exp.amount_inr;
    else if (exp.status === 'pending') pendingPaymentsInr += exp.amount_inr;
    else estimatedExpensesInr += exp.amount_inr;

    categoryTotals.set(exp.category, (categoryTotals.get(exp.category) || 0) + exp.amount_inr);
    timelineMap.set(exp.expense_date, (timelineMap.get(exp.expense_date) || 0) + exp.amount_inr);
  }

  const totalCommittedAndEstimated = confirmedExpensesInr + pendingPaymentsInr + estimatedExpensesInr;
  const remainingBudgetInr = trip.budget_inr - (confirmedExpensesInr + pendingPaymentsInr);
  const overspendingAlert = totalCommittedAndEstimated > trip.budget_inr || remainingBudgetInr < 0;
  const overspendAmountInr = Math.max(0, totalCommittedAndEstimated - trip.budget_inr);

  const categoryBreakdown = Array.from(categoryTotals.entries()).map(([category, amountInr]) => ({
    category,
    amountInr,
    percentage: totalCommittedAndEstimated > 0 ? Math.round((amountInr / totalCommittedAndEstimated) * 100) : 0,
  }));

  const dailyTimeline = Array.from(timelineMap.entries()).map(([date, amountInr]) => ({
    date,
    label: date.slice(5),
    amountInr,
  }));

  const suggestions: string[] = [];
  if (overspendingAlert) {
    suggestions.push(
      `Your projected spend exceeds ₹${trip.budget_inr.toLocaleString('en-IN')} by ₹${overspendAmountInr.toLocaleString('en-IN')}. Consider switching from flight to overnight 3AC train to save ~₹2,400.`
    );
  } else {
    suggestions.push(`You still have ₹${remainingBudgetInr.toLocaleString('en-IN')} unspent against confirmed bookings.`);
  }
  suggestions.push('Book heritage stays 48+ hours ahead for free cancellation flexibility and lower nightly rates.');
  suggestions.push('Combine local sightseeing stops via day-pass EV cabs instead of point-to-point rides to reduce local transport spend by ~25%.');

  return {
    tripId: trip.id,
    tripTitle: trip.title,
    totalAllocatedInr: trip.budget_inr,
    estimatedExpensesInr,
    confirmedExpensesInr,
    pendingPaymentsInr,
    refundAmountsInr,
    remainingBudgetInr,
    overspendingAlert,
    overspendAmountInr,
    categoryBreakdown,
    dailyTimeline,
    aiSavingsSuggestions: suggestions,
  };
}

export function listBookings(userId: string): BookingRecord[] {
  const rows = db
    .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as Array<{
    id: string;
    user_id: string;
    trip_id: string | null;
    booking_ref: string;
    transaction_id: string;
    idempotency_key: string;
    item_type: BookingRecord['itemType'];
    item_id: string;
    provider_name: string;
    item_title: string;
    origin: string | null;
    destination: string;
    check_in_or_departure: string;
    check_out_or_arrival: string;
    travellers_count: number;
    amount_inr: number;
    status: BookingStatus;
    cancellation_policy: string;
    refund_amount_inr: number;
    consent_record_id: string | null;
    is_demo: number;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    tripId: r.trip_id,
    bookingRef: r.booking_ref,
    transactionId: r.transaction_id,
    idempotencyKey: r.idempotency_key,
    itemType: r.item_type,
    itemId: r.item_id,
    providerName: r.provider_name,
    itemTitle: r.item_title,
    origin: r.origin,
    destination: r.destination,
    checkInOrDeparture: r.check_in_or_departure,
    checkOutOrArrival: r.check_out_or_arrival,
    travellersCount: r.travellers_count,
    amountInr: r.amount_inr,
    status: r.status,
    cancellationPolicy: r.cancellation_policy,
    refundAmountInr: r.refund_amount_inr,
    consentRecordId: r.consent_record_id,
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function createBooking(params: {
  userId: string;
  tripId?: string;
  itemType: 'transport' | 'hotel' | 'activity' | 'package';
  itemId: string;
  checkInOrDeparture?: string;
  checkOutOrArrival?: string;
  travellersCount?: number;
  nights?: number;
  consentAccepted: boolean;
  overspendApproved?: boolean;
  idempotencyKey?: string;
  channel?: string;
}): {
  requiresApproval: boolean;
  requiresBudgetOverride: boolean;
  duplicatePrevented: boolean;
  approvalSummary: {
    providerName: string;
    itemTitle: string;
    amountInr: number;
    dates: string;
    cancellationPolicy: string;
    remainingBudgetAfterInr: number;
  };
  booking?: BookingRecord;
  message: string;
} {
  const travellersCount = Math.max(1, params.travellersCount || 1);
  const nights = Math.max(1, params.nights || 2);
  const checkIn = params.checkInOrDeparture || '2026-12-18';
  const checkOut = params.checkOutOrArrival || addDaysIso(checkIn, nights);

  // Idempotency check
  if (params.idempotencyKey) {
    const existing = db
      .prepare('SELECT id FROM bookings WHERE idempotency_key = ? AND user_id = ?')
      .get(params.idempotencyKey, params.userId) as { id: string } | undefined;
    if (existing) {
      const booking = listBookings(params.userId).find((b) => b.id === existing.id)!;
      return {
        requiresApproval: false,
        requiresBudgetOverride: false,
        duplicatePrevented: true,
        approvalSummary: {
          providerName: booking.providerName,
          itemTitle: booking.itemTitle,
          amountInr: booking.amountInr,
          dates: `${booking.checkInOrDeparture} to ${booking.checkOutOrArrival}`,
          cancellationPolicy: booking.cancellationPolicy,
          remainingBudgetAfterInr: getBudgetSummary(params.userId, params.tripId).remainingBudgetInr,
        },
        booking,
        message: `Duplicate booking prevented via idempotency key. Existing reference ${booking.bookingRef} returned.`,
      };
    }
  }

  let providerName = 'VOYAGEAI Verified Partner';
  let itemTitle = 'Travel Service';
  let origin: string | null = null;
  let destination = 'Goa';
  let amountInr = 2500;
  let cancellationPolicy = 'Free cancellation up to 24 hours prior';
  let category: ExpenseCategory = 'Miscellaneous';

  if (params.itemType === 'transport') {
    const t = db.prepare('SELECT * FROM transport_options WHERE id = ?').get(params.itemId) as
      | {
          provider: string;
          route_code: string;
          origin: string;
          destination: string;
          price_inr: number;
          travel_class: string;
          cancellation_policy: string;
        }
      | undefined;
    if (!t) throw new Error(`Transport option ${params.itemId} not found.`);
    providerName = t.provider;
    itemTitle = `${t.origin} → ${t.destination} (${t.route_code} · ${t.travel_class})`;
    origin = t.origin;
    destination = t.destination;
    amountInr = t.price_inr * travellersCount;
    cancellationPolicy = t.cancellation_policy;
    category = 'Transport';
  } else if (params.itemType === 'hotel') {
    const h = db.prepare('SELECT * FROM hotels WHERE id = ?').get(params.itemId) as
      | {
          name: string;
          destination: string;
          area: string;
          price_per_night_inr: number;
          cancellation_policy: string;
        }
      | undefined;
    if (!h) throw new Error(`Hotel ${params.itemId} not found.`);
    providerName = h.name;
    itemTitle = `${nights} Nights Stay · ${h.area}`;
    destination = h.destination;
    amountInr = h.price_per_night_inr * nights;
    cancellationPolicy = h.cancellation_policy;
    category = 'Accommodation';
  } else if (params.itemType === 'activity') {
    const a = db.prepare('SELECT * FROM activities WHERE id = ?').get(params.itemId) as
      | {
          title: string;
          destination: string;
          price_inr: number;
        }
      | undefined;
    if (!a) throw new Error(`Activity ${params.itemId} not found.`);
    providerName = `${a.destination} Certified Experience`;
    itemTitle = a.title;
    destination = a.destination;
    amountInr = a.price_inr * travellersCount;
    cancellationPolicy = 'Free cancellation up to 12 hours before activity';
    category = 'Activities';
  }

  const budget = getBudgetSummary(params.userId, params.tripId);
  const remainingAfter = budget.remainingBudgetInr - amountInr;
  const exceedsBudget = remainingAfter < 0;

  const approvalSummary = {
    providerName,
    itemTitle,
    amountInr,
    dates: `${checkIn} to ${checkOut}`,
    cancellationPolicy,
    remainingBudgetAfterInr: remainingAfter,
  };

  if (!params.consentAccepted) {
    return {
      requiresApproval: true,
      requiresBudgetOverride: exceedsBudget,
      duplicatePrevented: false,
      approvalSummary,
      message: `Explicit approval required before booking ${providerName} for ₹${amountInr.toLocaleString('en-IN')}.`,
    };
  }

  if (exceedsBudget && !params.overspendApproved) {
    return {
      requiresApproval: true,
      requiresBudgetOverride: true,
      duplicatePrevented: false,
      approvalSummary,
      message: `This booking (₹${amountInr.toLocaleString('en-IN')}) exceeds your remaining budget of ₹${budget.remainingBudgetInr.toLocaleString('en-IN')}. Confirm budget override to proceed.`,
    };
  }

  const now = new Date().toISOString();
  const consentId = `consent-${crypto.randomBytes(4).toString('hex')}`;
  const bookingId = `bkg-${crypto.randomBytes(5).toString('hex')}`;
  const bookingRef = `VYG-${crypto.randomInt(10000, 99999)}`;
  const transactionId = `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const idempotencyKey = params.idempotencyKey || `idem-${crypto.randomBytes(6).toString('hex')}`;

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO user_consents (id, user_id, action_type, provider_name, amount_inr, terms_summary, approved, channel, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(consentId, params.userId, 'create_booking', providerName, amountInr, cancellationPolicy, 1, params.channel || 'web_ui', now);

    db.prepare(`
      INSERT INTO bookings (
        id, user_id, trip_id, booking_ref, transaction_id, idempotency_key,
        item_type, item_id, provider_name, item_title, origin, destination,
        check_in_or_departure, check_out_or_arrival, travellers_count,
        amount_inr, status, cancellation_policy, refund_amount_inr, consent_record_id,
        is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      bookingId,
      params.userId,
      budget.tripId !== 'none' ? budget.tripId : null,
      bookingRef,
      transactionId,
      idempotencyKey,
      params.itemType,
      params.itemId,
      providerName,
      itemTitle,
      origin,
      destination,
      checkIn,
      checkOut,
      travellersCount,
      amountInr,
      'Confirmed',
      cancellationPolicy,
      0,
      consentId,
      1,
      now,
      now
    );

    db.prepare(`
      INSERT INTO transactions (id, booking_id, user_id, transaction_ref, tx_type, amount_inr, status, verified, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(`tx-${crypto.randomBytes(4).toString('hex')}`, bookingId, params.userId, transactionId, 'debit', amountInr, 'Completed', 1, now);

    if (budget.tripId !== 'none') {
      db.prepare(`
        INSERT INTO expenses (id, trip_id, user_id, booking_id, category, description, amount_inr, status, expense_date, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `exp-${crypto.randomBytes(4).toString('hex')}`,
        budget.tripId,
        params.userId,
        bookingId,
        category,
        `${providerName} · ${itemTitle}`,
        amountInr,
        'confirmed',
        checkIn,
        now
      );
    }

    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, message, is_read, is_simulated, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `ntf-${crypto.randomBytes(4).toString('hex')}`,
      params.userId,
      'booking_confirmation',
      `Booking Verified · ${bookingRef}`,
      `Simulated confirmation for ${providerName} (₹${amountInr.toLocaleString('en-IN')}). Ref: ${transactionId}.`,
      0,
      1,
      now
    );

    if (exceedsBudget) {
      db.prepare(`
        INSERT INTO notifications (id, user_id, type, title, message, is_read, is_simulated, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `ntf-${crypto.randomBytes(4).toString('hex')}`,
        params.userId,
        'budget_warning',
        'Budget Overspend Warning',
        `Booking ${bookingRef} exceeded your allocated budget by ₹${Math.abs(remainingAfter).toLocaleString('en-IN')}.`,
        0,
        1,
        now
      );
    }
  });

  tx();
  const created = listBookings(params.userId).find((b) => b.id === bookingId)!;

  return {
    requiresApproval: false,
    requiresBudgetOverride: false,
    duplicatePrevented: false,
    approvalSummary,
    booking: created,
    message: `Booking verified and confirmed (${bookingRef}). Simulated transaction ${transactionId} completed.`,
  };
}

export function modifyBooking(params: {
  userId: string;
  bookingIdOrRef: string;
  newCheckIn?: string;
  newCheckOut?: string;
  travellersCount?: number;
  consentAccepted: boolean;
}): { requiresApproval: boolean; booking?: BookingRecord; message: string } {
  const existing = listBookings(params.userId).find(
    (b) => b.id === params.bookingIdOrRef || b.bookingRef.toUpperCase() === params.bookingIdOrRef.toUpperCase()
  );
  if (!existing) throw new Error(`Booking ${params.bookingIdOrRef} not found.`);
  if (existing.status === 'Cancelled' || existing.status === 'Refunded') {
    throw new Error(`Booking ${existing.bookingRef} is already ${existing.status} and cannot be modified.`);
  }

  if (!params.consentAccepted) {
    return {
      requiresApproval: true,
      booking: existing,
      message: `Please approve rescheduling ${existing.providerName} (${existing.bookingRef}) to ${params.newCheckIn || existing.checkInOrDeparture}. ${existing.cancellationPolicy}.`,
    };
  }

  const now = new Date().toISOString();
  const nextCheckIn = params.newCheckIn || existing.checkInOrDeparture;
  const nextCheckOut = params.newCheckOut || existing.checkOutOrArrival;
  const nextTravellers = params.travellersCount || existing.travellersCount;

  db.prepare(`
    INSERT INTO user_consents (id, user_id, action_type, provider_name, amount_inr, terms_summary, approved, channel, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `consent-${crypto.randomBytes(4).toString('hex')}`,
    params.userId,
    'modify_booking',
    existing.providerName,
    existing.amountInr,
    `Rescheduled to ${nextCheckIn} – ${nextCheckOut}`,
    1,
    'web_ui',
    now
  );

  db.prepare(`
    UPDATE bookings
    SET check_in_or_departure = ?, check_out_or_arrival = ?, travellers_count = ?, status = 'Modified', updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(nextCheckIn, nextCheckOut, nextTravellers, now, existing.id, params.userId);

  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, message, is_read, is_simulated, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `ntf-${crypto.randomBytes(4).toString('hex')}`,
    params.userId,
    'itinerary_change',
    `Booking Rescheduled · ${existing.bookingRef}`,
    `${existing.providerName} updated to ${nextCheckIn} – ${nextCheckOut}.`,
    0,
    1,
    now
  );

  const updated = listBookings(params.userId).find((b) => b.id === existing.id)!;
  return {
    requiresApproval: false,
    booking: updated,
    message: `Booking ${updated.bookingRef} modified to ${nextCheckIn} – ${nextCheckOut}.`,
  };
}

export function cancelBooking(params: {
  userId: string;
  bookingIdOrRef: string;
  consentAccepted: boolean;
}): { requiresApproval: boolean; booking?: BookingRecord; message: string } {
  const existing = listBookings(params.userId).find(
    (b) => b.id === params.bookingIdOrRef || b.bookingRef.toUpperCase() === params.bookingIdOrRef.toUpperCase()
  );
  if (!existing) throw new Error(`Booking ${params.bookingIdOrRef} not found.`);
  if (existing.status === 'Cancelled' || existing.status === 'Refunded') {
    return {
      requiresApproval: false,
      booking: existing,
      message: `Booking ${existing.bookingRef} is already ${existing.status}.`,
    };
  }

  const refundAmount = existing.cancellationPolicy.toLowerCase().includes('free')
    ? existing.amountInr
    : Math.round(existing.amountInr * 0.85);

  if (!params.consentAccepted) {
    return {
      requiresApproval: true,
      booking: existing,
      message: `Confirm cancellation of ${existing.providerName} (${existing.bookingRef})? Refund amount: ₹${refundAmount.toLocaleString('en-IN')} per policy (${existing.cancellationPolicy}).`,
    };
  }

  const now = new Date().toISOString();
  const refundTxRef = `RFND-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO user_consents (id, user_id, action_type, provider_name, amount_inr, terms_summary, approved, channel, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `consent-${crypto.randomBytes(4).toString('hex')}`,
      params.userId,
      'cancel_booking',
      existing.providerName,
      refundAmount,
      existing.cancellationPolicy,
      1,
      'web_ui',
      now
    );

    db.prepare(`
      UPDATE bookings SET status = 'Refunded', refund_amount_inr = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(refundAmount, now, existing.id, params.userId);

    db.prepare(`
      INSERT INTO transactions (id, booking_id, user_id, transaction_ref, tx_type, amount_inr, status, verified, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(`tx-${crypto.randomBytes(4).toString('hex')}`, existing.id, params.userId, refundTxRef, 'refund', refundAmount, 'Refunded', 1, now);

    db.prepare(`UPDATE expenses SET status = 'refunded' WHERE booking_id = ? AND user_id = ?`).run(existing.id, params.userId);

    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, message, is_read, is_simulated, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `ntf-${crypto.randomBytes(4).toString('hex')}`,
      params.userId,
      'refund_update',
      `Refund Processed · ${existing.bookingRef}`,
      `Simulated refund of ₹${refundAmount.toLocaleString('en-IN')} credited (${refundTxRef}).`,
      0,
      1,
      now
    );
  });

  tx();
  const updated = listBookings(params.userId).find((b) => b.id === existing.id)!;
  return {
    requiresApproval: false,
    booking: updated,
    message: `Booking ${updated.bookingRef} cancelled and simulated refund of ₹${refundAmount.toLocaleString('en-IN')} processed (${refundTxRef}).`,
  };
}

export function getBookingStatus(userId: string, bookingIdOrRef?: string): {
  bookings: BookingRecord[];
  matched?: BookingRecord;
} {
  const bookings = listBookings(userId);
  if (!bookingIdOrRef) return { bookings };
  const matched = bookings.find(
    (b) => b.id === bookingIdOrRef || b.bookingRef.toUpperCase() === bookingIdOrRef.toUpperCase()
  );
  return { bookings, matched };
}

export function listGroups(userId: string): TravelGroup[] {
  const groups = db
    .prepare('SELECT * FROM travel_groups WHERE owner_user_id = ? ORDER BY created_at DESC')
    .all(userId) as Array<{
    id: string;
    name: string;
    destination: string;
    start_date: string;
    end_date: string;
    common_budget_inr: number;
    split_mode: 'equal' | 'custom';
    group_recommendation: string;
    created_at: string;
  }>;

  return groups.map((g) => {
    const members = db
      .prepare('SELECT * FROM group_members WHERE group_id = ?')
      .all(g.id) as Array<{
      id: string;
      group_id: string;
      name: string;
      email: string;
      preference_note: string;
      contribution_inr: number;
      share_inr: number;
      settled: number;
    }>;
    return {
      id: g.id,
      name: g.name,
      destination: g.destination,
      startDate: g.start_date,
      endDate: g.end_date,
      commonBudgetInr: g.common_budget_inr,
      splitMode: g.split_mode,
      groupRecommendation: g.group_recommendation,
      members: members.map((m) => ({
        id: m.id,
        groupId: m.group_id,
        name: m.name,
        email: m.email,
        preferenceNote: m.preference_note,
        contributionInr: m.contribution_inr,
        shareInr: m.share_inr,
        settled: Boolean(m.settled),
      })),
      createdAt: g.created_at,
    };
  });
}

export function createGroup(params: {
  userId: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  commonBudgetInr: number;
  splitMode: 'equal' | 'custom';
  memberNames: string[];
}): TravelGroup {
  const destination = normalizeCity(params.destination) || 'Goa';
  const id = `grp-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const names = params.memberNames.length > 0 ? params.memberNames : ['You', 'Friend 1', 'Friend 2'];
  const equalShare = Math.round(params.commonBudgetInr / names.length);

  const stays = searchStays({ destination, familyFriendly: true });
  const recommendation = stays[0]
    ? `AI Group Match: ${stays[0].name} in ${stays[0].area} (₹${stays[0].pricePerNightInr.toLocaleString('en-IN')}/night) + shared group transit fits ₹${equalShare.toLocaleString('en-IN')}/person.`
    : `Balanced group package for ${names.length} travellers in ${destination} within ₹${params.commonBudgetInr.toLocaleString('en-IN')}.`;

  db.prepare(`
    INSERT INTO travel_groups (id, owner_user_id, name, destination, start_date, end_date, common_budget_inr, split_mode, group_recommendation, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, params.userId, params.name, destination, params.startDate, params.endDate, params.commonBudgetInr, params.splitMode, recommendation, now);

  const insertMem = db.prepare(`
    INSERT INTO group_members (id, group_id, name, email, preference_note, contribution_inr, share_inr, settled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  names.forEach((n, idx) => {
    const slug = n.toLowerCase().replace(/[^a-z0-9]/g, '') || `member${idx + 1}`;
    insertMem.run(
      `gm-${crypto.randomBytes(4).toString('hex')}`,
      id,
      n.trim(),
      `${slug}@voyageai.demo`,
      idx === 0 ? 'Group organizer' : 'Flexible travel preference',
      idx === 0 ? equalShare : 0,
      equalShare,
      idx === 0 ? 1 : 0
    );
  });

  return listGroups(params.userId).find((g) => g.id === id)!;
}

export function listNotifications(userId: string): NotificationItem[] {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(userId) as Array<{
    id: string;
    user_id: string;
    type: NotificationItem['type'];
    title: string;
    message: string;
    is_read: number;
    is_simulated: number;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    type: r.type,
    title: r.title,
    message: r.message,
    isRead: Boolean(r.is_read),
    isSimulated: Boolean(r.is_simulated),
    createdAt: r.created_at,
  }));
}

export function logMcpExecution(entry: Omit<McpExecutionLog, 'id' | 'createdAt'>): McpExecutionLog {
  const id = `mcp-${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO mcp_execution_logs (id, tool_name, request_payload, response_payload, status, execution_time_ms, caller_type, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.toolName,
    entry.requestPayload,
    entry.responsePayload,
    entry.status,
    entry.executionTimeMs,
    entry.callerType,
    createdAt
  );
  return { id, createdAt, ...entry };
}

export function listMcpLogs(): McpExecutionLog[] {
  const rows = db
    .prepare('SELECT * FROM mcp_execution_logs ORDER BY created_at DESC LIMIT 40')
    .all() as Array<{
    id: string;
    tool_name: string;
    request_payload: string;
    response_payload: string;
    status: 'success' | 'error';
    execution_time_ms: number;
    caller_type: McpExecutionLog['callerType'];
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    toolName: r.tool_name,
    requestPayload: r.request_payload,
    responsePayload: r.response_payload,
    status: r.status,
    executionTimeMs: r.execution_time_ms,
    callerType: r.caller_type,
    createdAt: r.created_at,
  }));
}
