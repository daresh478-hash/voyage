import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  cancelBooking,
  compareOptions,
  createBooking,
  createItinerary,
  getBookingStatus,
  getBudgetSummary,
  logMcpExecution,
  modifyBooking,
  searchActivities,
  searchStays,
  searchTransport,
} from './travelService';
import { resolveUserId } from './security';

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  sampleArgs: Record<string, unknown>;
}

export const MCP_TOOL_CATALOG: McpToolDefinition[] = [
  {
    name: 'search_transport',
    title: 'Search Transport',
    description: 'Search flights, trains, buses, and local transport across Indian cities with price, duration, and class filters.',
    sampleArgs: { origin: 'Chennai', destination: 'Bangalore', mode: 'train', sortBy: 'price' },
  },
  {
    name: 'search_stays',
    title: 'Search Stays',
    description: 'Discover family-friendly and budget hotels with amenities, ratings, check-in/out times, and cancellation terms.',
    sampleArgs: { destination: 'Ooty', familyFriendly: true, maxPricePerNightInr: 3500 },
  },
  {
    name: 'search_activities',
    title: 'Search Activities',
    description: 'Find curated attractions, cultural walks, adventure experiences, and guided tours at an Indian destination.',
    sampleArgs: { destination: 'Goa', familyFriendly: true },
  },
  {
    name: 'compare_options',
    title: 'Compare Options',
    description: 'AI smart comparison ranking transport or stay options with reasoned badges (Best Value, Lowest Price, Fastest Route).',
    sampleArgs: { category: 'transport', origin: 'Chennai', destination: 'Bangalore', budgetInr: 5000 },
  },
  {
    name: 'create_itinerary',
    title: 'Create Itinerary',
    description: 'Generate a day-wise itinerary with transport, hotel, morning/afternoon/evening schedule, meals, and route coordinates.',
    sampleArgs: { origin: 'Chennai', destination: 'Goa', daysCount: 5, travellersCount: 2, budgetInr: 15000 },
  },
  {
    name: 'create_booking',
    title: 'Create Booking',
    description: 'Execute a consent-verified, idempotent simulated booking with budget overspend protection and receipt generation.',
    sampleArgs: {
      itemType: 'hotel',
      itemId: 'htl-oot-1',
      checkInOrDeparture: '2026-12-26',
      nights: 2,
      travellersCount: 2,
      consentAccepted: true,
      idempotencyKey: 'mcp-demo-ooty-1',
    },
  },
  {
    name: 'modify_booking',
    title: 'Modify Booking',
    description: 'Reschedule dates or guest count on an active booking after explicit user consent.',
    sampleArgs: {
      bookingIdOrRef: 'VYG-84219',
      newCheckIn: '2026-12-20',
      newCheckOut: '2026-12-22',
      consentAccepted: true,
    },
  },
  {
    name: 'cancel_booking',
    title: 'Cancel Booking',
    description: 'Cancel a booking with explicit user consent and compute simulated refund per cancellation policy.',
    sampleArgs: { bookingIdOrRef: 'VYG-84219', consentAccepted: false },
  },
  {
    name: 'get_budget',
    title: 'Get Budget',
    description: 'Retrieve real-time INR budget telemetry, category spending, remaining balance, and AI savings advice.',
    sampleArgs: {},
  },
  {
    name: 'get_booking_status',
    title: 'Get Booking Status',
    description: 'Verify current booking statuses, transaction IDs, and cancellation terms for a user or booking reference.',
    sampleArgs: { bookingIdOrRef: 'VYG-84219' },
  },
];

export function executeMcpToolDirect(
  toolName: string,
  args: Record<string, unknown>,
  userId: string,
  callerType: 'mcp_http' | 'developer_console' | 'voice_agent' = 'developer_console'
): unknown {
  const started = Date.now();
  try {
    let result: unknown;
    switch (toolName) {
      case 'search_transport':
        result = searchTransport(
          z
            .object({
              origin: z.string().optional(),
              destination: z.string().optional(),
              mode: z.enum(['flight', 'train', 'bus', 'local', 'all']).optional(),
              maxPriceInr: z.number().optional(),
              maxDurationMinutes: z.number().optional(),
              sortBy: z.enum(['price', 'duration', 'convenience']).optional(),
            })
            .parse(args)
        );
        break;
      case 'search_stays':
        result = searchStays(
          z
            .object({
              destination: z.string().optional(),
              maxPricePerNightInr: z.number().optional(),
              familyFriendly: z.boolean().optional(),
              minRating: z.number().optional(),
              amenity: z.string().optional(),
            })
            .parse(args)
        );
        break;
      case 'search_activities':
        result = searchActivities(
          z
            .object({
              destination: z.string().optional(),
              category: z.string().optional(),
              familyFriendly: z.boolean().optional(),
              maxPriceInr: z.number().optional(),
            })
            .parse(args)
        );
        break;
      case 'compare_options':
        result = compareOptions(
          z
            .object({
              category: z.enum(['transport', 'stays']),
              origin: z.string().optional(),
              destination: z.string().min(1),
              budgetInr: z.number().optional(),
              familyFriendly: z.boolean().optional(),
            })
            .parse(args)
        );
        break;
      case 'create_itinerary':
        result = createItinerary({
          userId,
          ...z
            .object({
              origin: z.string().optional(),
              destination: z.string().min(1),
              startDate: z.string().optional(),
              daysCount: z.number().int().min(1).max(10).optional(),
              travellersCount: z.number().int().min(1).max(20).optional(),
              budgetInr: z.number().optional(),
              familyFriendly: z.boolean().optional(),
            })
            .parse(args),
        });
        break;
      case 'create_booking':
        result = createBooking({
          userId,
          channel: callerType,
          ...z
            .object({
              itemType: z.enum(['transport', 'hotel', 'activity', 'package']),
              itemId: z.string().min(1),
              checkInOrDeparture: z.string().optional(),
              checkOutOrArrival: z.string().optional(),
              travellersCount: z.number().int().min(1).optional(),
              nights: z.number().int().min(1).optional(),
              consentAccepted: z.boolean(),
              overspendApproved: z.boolean().optional(),
              idempotencyKey: z.string().optional(),
            })
            .parse(args),
        });
        break;
      case 'modify_booking':
        result = modifyBooking({
          userId,
          ...z
            .object({
              bookingIdOrRef: z.string().min(1),
              newCheckIn: z.string().optional(),
              newCheckOut: z.string().optional(),
              travellersCount: z.number().int().min(1).optional(),
              consentAccepted: z.boolean(),
            })
            .parse(args),
        });
        break;
      case 'cancel_booking':
        result = cancelBooking({
          userId,
          ...z
            .object({
              bookingIdOrRef: z.string().min(1),
              consentAccepted: z.boolean(),
            })
            .parse(args),
        });
        break;
      case 'get_budget':
        result = getBudgetSummary(userId, typeof args.tripId === 'string' ? args.tripId : undefined);
        break;
      case 'get_booking_status':
        result = getBookingStatus(userId, typeof args.bookingIdOrRef === 'string' ? args.bookingIdOrRef : undefined);
        break;
      default:
        throw new Error(`Unknown MCP tool: ${toolName}`);
    }

    const elapsed = Date.now() - started;
    logMcpExecution({
      toolName,
      requestPayload: JSON.stringify(args),
      responsePayload: JSON.stringify(result).slice(0, 3000),
      status: 'success',
      executionTimeMs: elapsed,
      callerType,
    });
    return result;
  } catch (err) {
    const elapsed = Date.now() - started;
    const message = err instanceof Error ? err.message : 'Tool execution error';
    logMcpExecution({
      toolName,
      requestPayload: JSON.stringify(args),
      responsePayload: JSON.stringify({ error: message }),
      status: 'error',
      executionTimeMs: elapsed,
      callerType,
    });
    throw err;
  }
}

export function createVoyageMcpServer(userId: string): McpServer {
  const server = new McpServer({
    name: 'voyageai-mcp-server',
    version: '1.0.0',
  });

  const wrap = (toolName: string, args: Record<string, unknown>) => {
    try {
      const data = executeMcpToolDirect(toolName, args, userId, 'mcp_http');
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({ error: err instanceof Error ? err.message : 'Execution failed' }),
          },
        ],
      };
    }
  };

  server.registerTool(
    'search_transport',
    {
      title: 'Search Transport',
      description: MCP_TOOL_CATALOG[0].description,
      inputSchema: {
        origin: z.string().optional(),
        destination: z.string().optional(),
        mode: z.enum(['flight', 'train', 'bus', 'local', 'all']).optional(),
        maxPriceInr: z.number().optional(),
        maxDurationMinutes: z.number().optional(),
        sortBy: z.enum(['price', 'duration', 'convenience']).optional(),
      },
    },
    async (args) => wrap('search_transport', args)
  );

  server.registerTool(
    'search_stays',
    {
      title: 'Search Stays',
      description: MCP_TOOL_CATALOG[1].description,
      inputSchema: {
        destination: z.string().optional(),
        maxPricePerNightInr: z.number().optional(),
        familyFriendly: z.boolean().optional(),
        minRating: z.number().optional(),
        amenity: z.string().optional(),
      },
    },
    async (args) => wrap('search_stays', args)
  );

  server.registerTool(
    'search_activities',
    {
      title: 'Search Activities',
      description: MCP_TOOL_CATALOG[2].description,
      inputSchema: {
        destination: z.string().optional(),
        category: z.string().optional(),
        familyFriendly: z.boolean().optional(),
        maxPriceInr: z.number().optional(),
      },
    },
    async (args) => wrap('search_activities', args)
  );

  server.registerTool(
    'compare_options',
    {
      title: 'Compare Options',
      description: MCP_TOOL_CATALOG[3].description,
      inputSchema: {
        category: z.enum(['transport', 'stays']),
        origin: z.string().optional(),
        destination: z.string().min(1),
        budgetInr: z.number().optional(),
        familyFriendly: z.boolean().optional(),
      },
    },
    async (args) => wrap('compare_options', args)
  );

  server.registerTool(
    'create_itinerary',
    {
      title: 'Create Itinerary',
      description: MCP_TOOL_CATALOG[4].description,
      inputSchema: {
        origin: z.string().optional(),
        destination: z.string().min(1),
        startDate: z.string().optional(),
        daysCount: z.number().int().min(1).max(10).optional(),
        travellersCount: z.number().int().min(1).max(20).optional(),
        budgetInr: z.number().optional(),
        familyFriendly: z.boolean().optional(),
      },
    },
    async (args) => wrap('create_itinerary', args)
  );

  server.registerTool(
    'create_booking',
    {
      title: 'Create Booking',
      description: MCP_TOOL_CATALOG[5].description,
      inputSchema: {
        itemType: z.enum(['transport', 'hotel', 'activity', 'package']),
        itemId: z.string().min(1),
        checkInOrDeparture: z.string().optional(),
        checkOutOrArrival: z.string().optional(),
        travellersCount: z.number().int().min(1).optional(),
        nights: z.number().int().min(1).optional(),
        consentAccepted: z.boolean(),
        overspendApproved: z.boolean().optional(),
        idempotencyKey: z.string().optional(),
      },
    },
    async (args) => wrap('create_booking', args)
  );

  server.registerTool(
    'modify_booking',
    {
      title: 'Modify Booking',
      description: MCP_TOOL_CATALOG[6].description,
      inputSchema: {
        bookingIdOrRef: z.string().min(1),
        newCheckIn: z.string().optional(),
        newCheckOut: z.string().optional(),
        travellersCount: z.number().int().min(1).optional(),
        consentAccepted: z.boolean(),
      },
    },
    async (args) => wrap('modify_booking', args)
  );

  server.registerTool(
    'cancel_booking',
    {
      title: 'Cancel Booking',
      description: MCP_TOOL_CATALOG[7].description,
      inputSchema: {
        bookingIdOrRef: z.string().min(1),
        consentAccepted: z.boolean(),
      },
    },
    async (args) => wrap('cancel_booking', args)
  );

  server.registerTool(
    'get_budget',
    {
      title: 'Get Budget',
      description: MCP_TOOL_CATALOG[8].description,
      inputSchema: { tripId: z.string().optional() },
    },
    async (args) => wrap('get_budget', args)
  );

  server.registerTool(
    'get_booking_status',
    {
      title: 'Get Booking Status',
      description: MCP_TOOL_CATALOG[9].description,
      inputSchema: { bookingIdOrRef: z.string().optional() },
    },
    async (args) => wrap('get_booking_status', args)
  );

  return server;
}

export async function handleMcpHttpRequest(req: Request, res: Response): Promise<void> {
  const userId = resolveUserId(req);
  const server = createVoyageMcpServer(userId);
  try {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('MCP request error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP server error' },
        id: null,
      });
    }
  }
}
