export type LanguageCode = 'en-IN' | 'hi-IN' | 'ta-IN' | 'hinglish' | 'tanglish';

export type BookingStatus =
  | 'Pending Approval'
  | 'Processing'
  | 'Confirmed'
  | 'Modified'
  | 'Cancelled'
  | 'Refund Pending'
  | 'Refunded'
  | 'Failed';

export type ExpenseCategory =
  | 'Transport'
  | 'Accommodation'
  | 'Food'
  | 'Activities'
  | 'Local transportation'
  | 'Miscellaneous';

export type RecommendationBadge =
  | 'Best Value'
  | 'Lowest Price'
  | 'Fastest Route'
  | 'AI Recommended'
  | 'Family Friendly'
  | 'Budget Friendly';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  preferredLanguage: LanguageCode;
  isDemo: boolean;
  createdAt: string;
}

export interface DestinationInfo {
  name: string;
  state: string;
  tagline: string;
  description: string;
  lat: number;
  lng: number;
  imageUrl?: string;
  accentGradient: string;
  idealDays: number;
  avgDailyCostInr: number;
  bestSeason: string;
  highlights: string[];
}

export interface TransportOption {
  id: string;
  mode: 'flight' | 'train' | 'bus' | 'local';
  provider: string;
  routeCode: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  priceInr: number;
  travelClass: string;
  seatsAvailable: number;
  convenienceScore: number;
  cancellationPolicy: string;
  isDemo: boolean;
  badges?: RecommendationBadge[];
  reason?: string;
}

export interface HotelOption {
  id: string;
  name: string;
  destination: string;
  area: string;
  lat: number;
  lng: number;
  pricePerNightInr: number;
  rating: number;
  amenities: string[];
  roomsAvailable: number;
  familyFriendly: boolean;
  cancellationPolicy: string;
  checkInTime: string;
  checkOutTime: string;
  isDemo: boolean;
  badges?: RecommendationBadge[];
  reason?: string;
}

export interface ActivityOption {
  id: string;
  title: string;
  destination: string;
  category: 'Attraction' | 'Adventure' | 'Cultural' | 'Sightseeing' | 'Family' | 'Guided Tour';
  durationHours: number;
  priceInr: number;
  lat: number;
  lng: number;
  familyFriendly: boolean;
  rating: number;
  description: string;
  isDemo: boolean;
}

export interface ItineraryDay {
  dayNumber: number;
  date: string;
  title: string;
  morning: string;
  afternoon: string;
  evening: string;
  meals: {
    breakfast: string;
    lunch: string;
    dinner: string;
  };
  estimatedCostInr: number;
  routeStops: Array<{ name: string; lat: number; lng: number }>;
}

export interface TransportModeCostSummary {
  id: string;
  provider: string;
  routeCode: string;
  oneWayPerPersonInr: number;
  totalForGroupRoundTripInr: number;
  durationMinutes: number;
}

export interface ItineraryCostBreakdown {
  selectedMode: 'train' | 'flight' | 'bus' | 'local';
  roundTripMultiplier: number;
  cheapestTrain: TransportModeCostSummary | null;
  cheapestFlight: TransportModeCostSummary | null;
  cheapestBus: TransportModeCostSummary | null;
  leastCostTransportMode: 'train' | 'flight' | 'bus';
  leastCostTransportInr: number;
  selectedTransportCostInr: number;
  stayCostInr: number;
  foodAndActivitiesCostInr: number;
  leastPossibleTripCostInr: number;
  flightTripTotalInr: number | null;
  savingsWithLeastCostInr: number;
}

export interface ItineraryRecord {
  id: string;
  tripId: string;
  userId: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  travellersCount: number;
  budgetInr: number;
  totalEstimatedCostInr: number;
  transportSummary: string;
  hotelSummary: string;
  costBreakdown?: ItineraryCostBreakdown;
  days: ItineraryDay[];
  createdAt: string;
  updatedAt: string;
}

export interface BookingRecord {
  id: string;
  userId: string;
  tripId: string | null;
  bookingRef: string;
  transactionId: string;
  idempotencyKey: string;
  itemType: 'transport' | 'hotel' | 'activity' | 'package';
  itemId: string;
  providerName: string;
  itemTitle: string;
  origin: string | null;
  destination: string;
  checkInOrDeparture: string;
  checkOutOrArrival: string;
  travellersCount: number;
  amountInr: number;
  status: BookingStatus;
  cancellationPolicy: string;
  refundAmountInr: number;
  consentRecordId: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetSummary {
  tripId: string;
  tripTitle: string;
  totalAllocatedInr: number;
  estimatedExpensesInr: number;
  confirmedExpensesInr: number;
  pendingPaymentsInr: number;
  refundAmountsInr: number;
  remainingBudgetInr: number;
  overspendingAlert: boolean;
  overspendAmountInr: number;
  categoryBreakdown: Array<{
    category: ExpenseCategory;
    amountInr: number;
    percentage: number;
  }>;
  dailyTimeline: Array<{
    date: string;
    label: string;
    amountInr: number;
  }>;
  aiSavingsSuggestions: string[];
}

export interface GroupMember {
  id: string;
  groupId: string;
  name: string;
  email: string;
  preferenceNote: string;
  contributionInr: number;
  shareInr: number;
  settled: boolean;
}

export interface TravelGroup {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  commonBudgetInr: number;
  splitMode: 'equal' | 'custom';
  groupRecommendation: string;
  members: GroupMember[];
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type:
    | 'booking_confirmation'
    | 'upcoming_departure'
    | 'checkin_reminder'
    | 'itinerary_change'
    | 'cancellation_update'
    | 'refund_update'
    | 'budget_warning'
    | 'group_update';
  title: string;
  message: string;
  isRead: boolean;
  isSimulated: boolean;
  createdAt: string;
}

export interface McpExecutionLog {
  id: string;
  toolName: string;
  requestPayload: string;
  responsePayload: string;
  status: 'success' | 'error';
  executionTimeMs: number;
  callerType: 'mcp_http' | 'developer_console' | 'voice_agent';
  createdAt: string;
}

export type NoScreensStage =
  | 'Understand'
  | 'Discover'
  | 'Compare'
  | 'Plan'
  | 'Approve'
  | 'Book'
  | 'Verify'
  | 'Manage';

export interface AssistantActionPreview {
  type: 'comparison' | 'itinerary' | 'booking_approval' | 'booking_verified' | 'budget' | 'bookings_list';
  payload: unknown;
}

export interface PendingAssistantApprovalContext {
  action?: 'create' | 'modify' | 'cancel';
  itemType?: 'transport' | 'hotel' | 'activity';
  itemId?: string;
  bookingIdOrRef?: string;
  newCheckIn?: string;
  newCheckOut?: string;
  nights?: number;
  travellersCount?: number;
  overspendApproved?: boolean;
}

export interface AssistantReply {
  replyText: string;
  spokenText: string;
  languageUsed: LanguageCode;
  intent: string;
  stage: NoScreensStage;
  clarificationNeeded: boolean;
  missingFields: string[];
  extractedEntities: {
    origin?: string;
    destination?: string;
    days?: number;
    budgetInr?: number;
    travellers?: number;
    mode?: string;
    familyFriendly?: boolean;
    date?: string;
  };
  suggestedFollowUps: string[];
  preview?: AssistantActionPreview;
  engine: 'gemini' | 'rule_based_fallback';
}
