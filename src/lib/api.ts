import type {
  ActivityOption,
  AssistantReply,
  BookingRecord,
  BudgetSummary,
  DestinationInfo,
  HotelOption,
  ItineraryRecord,
  LanguageCode,
  McpExecutionLog,
  NotificationItem,
  TransportOption,
  TravelGroup,
  UserProfile,
} from '../types/travel';

// Session token lives strictly in memory (never localStorage/sessionStorage)
let inMemoryToken = 'demo-guest';

export function setAuthToken(token: string) {
  inMemoryToken = token || 'demo-guest';
}

export function getAuthToken(): string {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Authorization', `Bearer ${inMemoryToken}`);

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  getHealth: () =>
    apiFetch<{ status: string; mcpEndpoint: string; geminiConfigured: boolean; geminiStatus?: string }>('/api/health'),

  getMe: () => apiFetch<{ user: UserProfile | null }>('/api/auth/me'),

  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    preferredLanguage: LanguageCode;
  }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  useGuestDemo: () =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/guest', { method: 'POST' }),

  updateLanguage: (language: LanguageCode) =>
    apiFetch<{ user: UserProfile }>('/api/auth/language', {
      method: 'PATCH',
      body: JSON.stringify({ language }),
    }),

  getDestinations: () => apiFetch<{ destinations: DestinationInfo[] }>('/api/destinations'),

  searchTransport: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    return apiFetch<{ results: TransportOption[]; isDemoData: boolean }>(
      `/api/search/transport?${qs.toString()}`
    );
  },

  searchStays: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) qs.set(k, String(v));
    });
    return apiFetch<{ results: HotelOption[]; isDemoData: boolean }>(
      `/api/search/stays?${qs.toString()}`
    );
  },

  searchActivities: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) qs.set(k, String(v));
    });
    return apiFetch<{ results: ActivityOption[]; isDemoData: boolean }>(
      `/api/search/activities?${qs.toString()}`
    );
  },

  compareOptions: (payload: {
    category: 'transport' | 'stays';
    origin?: string;
    destination: string;
    budgetInr?: number;
    familyFriendly?: boolean;
  }) =>
    apiFetch<{
      category: 'transport' | 'stays';
      summaryExplanation: string;
      recommendations: Array<TransportOption | HotelOption>;
    }>('/api/compare', { method: 'POST', body: JSON.stringify(payload) }),

  getItineraries: () => apiFetch<{ itineraries: ItineraryRecord[] }>('/api/itineraries'),

  createItinerary: (payload: {
    origin?: string;
    destination: string;
    startDate?: string;
    daysCount?: number;
    travellersCount?: number;
    budgetInr?: number;
    familyFriendly?: boolean;
    preferredTransportMode?: 'least_cost' | 'train' | 'flight' | 'bus';
  }) =>
    apiFetch<{ itinerary: ItineraryRecord }>('/api/itineraries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateItinerary: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ itinerary: ItineraryRecord }>(`/api/itineraries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getBookings: () => apiFetch<{ bookings: BookingRecord[] }>('/api/bookings'),

  createBooking: (payload: {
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
  }) =>
    apiFetch<{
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
    }>('/api/bookings', { method: 'POST', body: JSON.stringify(payload) }),

  modifyBooking: (
    ref: string,
    payload: {
      newCheckIn?: string;
      newCheckOut?: string;
      travellersCount?: number;
      consentAccepted: boolean;
    }
  ) =>
    apiFetch<{ requiresApproval: boolean; booking?: BookingRecord; message: string }>(
      `/api/bookings/${encodeURIComponent(ref)}/modify`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  cancelBooking: (ref: string, consentAccepted: boolean) =>
    apiFetch<{ requiresApproval: boolean; booking?: BookingRecord; message: string }>(
      `/api/bookings/${encodeURIComponent(ref)}/cancel`,
      { method: 'POST', body: JSON.stringify({ consentAccepted }) }
    ),

  getBudget: (tripId?: string) =>
    apiFetch<{ budget: BudgetSummary }>(`/api/budget${tripId ? `?tripId=${encodeURIComponent(tripId)}` : ''}`),

  allocateBudget: (budgetInr: number, tripId?: string) =>
    apiFetch<{ budget: BudgetSummary }>('/api/budget/allocate', {
      method: 'POST',
      body: JSON.stringify({ budgetInr, tripId }),
    }),

  getGroups: () => apiFetch<{ groups: TravelGroup[] }>('/api/groups'),

  createGroup: (payload: {
    name: string;
    destination: string;
    startDate: string;
    endDate: string;
    commonBudgetInr: number;
    splitMode: 'equal' | 'custom';
    memberNames: string[];
  }) =>
    apiFetch<{ group: TravelGroup }>('/api/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateGroupMember: (
    groupId: string,
    memberId: string,
    payload: { shareInr?: number; contributionInr?: number; preferenceNote?: string; settled?: boolean }
  ) =>
    apiFetch<{ groups: TravelGroup[] }>(`/api/groups/${groupId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getNotifications: () => apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    apiFetch<{ notifications: NotificationItem[] }>(`/api/notifications/${id}/read`, { method: 'POST' }),

  sendAssistantMessage: (payload: {
    message: string;
    language: LanguageCode;
    history?: Array<{ role: string; text: string }>;
    pendingApprovalItem?: {
      action?: 'create' | 'modify' | 'cancel';
      itemType?: 'transport' | 'hotel' | 'activity';
      itemId?: string;
      bookingIdOrRef?: string;
      newCheckIn?: string;
      newCheckOut?: string;
      nights?: number;
      travellersCount?: number;
      overspendApproved?: boolean;
    };
  }) =>
    apiFetch<AssistantReply>('/api/assistant', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMcpTools: () =>
    apiFetch<{
      endpoint: string;
      transport: string;
      tools: Array<{
        name: string;
        title: string;
        description: string;
        sampleArgs: Record<string, unknown>;
      }>;
    }>('/api/mcp/tools'),

  executeMcpTool: (
    toolName: string,
    args: Record<string, unknown>,
    callerType: 'mcp_http' | 'developer_console' | 'voice_agent' = 'developer_console'
  ) =>
    apiFetch<{
      status: string;
      executionTimeMs: number;
      result: unknown;
      logs: McpExecutionLog[];
    }>('/api/mcp/execute', {
      method: 'POST',
      body: JSON.stringify({ toolName, args, callerType }),
    }),

  getMcpLogs: () => apiFetch<{ logs: McpExecutionLog[] }>('/api/mcp/logs'),

  callRawMcpJsonRpc: async (method: string, params: Record<string, unknown>) => {
    const res = await fetch('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${inMemoryToken}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method,
        params,
      }),
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      const dataLine = text
        .split('\n')
        .find((line) => line.startsWith('data:'))
        ?.slice(5)
        .trim();
      if (dataLine) {
        try {
          return JSON.parse(dataLine);
        } catch {
          return { rawResponse: text };
        }
      }
      return { rawResponse: text };
    }
  },
};
