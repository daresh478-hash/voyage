import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { db, DESTINATIONS, initDatabase } from './server/db';
import {
  getUserProfileById,
  hashPassword,
  rateLimit,
  resolveUserId,
  signSessionToken,
  verifyPassword,
} from './server/security';
import {
  cancelBooking,
  compareOptions,
  createBooking,
  createGroup,
  createItinerary,
  getBookingStatus,
  getBudgetSummary,
  listBookings,
  listGroups,
  listItineraries,
  listMcpLogs,
  listNotifications,
  modifyBooking,
  searchActivities,
  searchStays,
  searchTransport,
  updateItinerary,
} from './server/travelService';
import { getGeminiDiagnostic, handleAssistantMessage } from './server/aiAssistant';
import { executeMcpToolDirect, handleMcpHttpRequest, MCP_TOOL_CATALOG } from './server/mcpServer';
import type { LanguageCode } from './src/types/travel';

initDatabase();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'VOYAGEAI',
      mcpEndpoint: '/mcp',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      geminiStatus: getGeminiDiagnostic(),
      timestamp: new Date().toISOString(),
    });
  });

  // Auth routes
  app.post('/api/auth/register', rateLimit('auth', 20, 60_000), (req, res) => {
    try {
      const schema = z.object({
        name: z.string().min(2).max(80),
        email: z.string().email(),
        phone: z.string().max(25).optional().default(''),
        password: z.string().min(6).max(128),
        preferredLanguage: z.enum(['en-IN', 'hi-IN', 'ta-IN', 'hinglish', 'tanglish']).optional().default('en-IN'),
      });
      const input = schema.parse(req.body);
      const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(input.email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const id = `usr-${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO users (id, name, email, phone, password_hash, preferred_language, is_demo, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?)
      `).run(id, input.name.trim(), input.email.toLowerCase(), input.phone, hashPassword(input.password), input.preferredLanguage, now);

      // Provision initial starter trip for new user so dashboard is immediately cohesive
      createItinerary({
        userId: id,
        origin: 'Chennai',
        destination: 'Goa',
        daysCount: 4,
        travellersCount: 2,
        budgetInr: 15000,
      });

      const token = signSessionToken(id);
      const user = getUserProfileById(id);
      res.status(201).json({ token, user });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid registration request' });
    }
  });

  app.post('/api/auth/login', rateLimit('auth', 25, 60_000), (req, res) => {
    try {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(1),
      });
      const input = schema.parse(req.body);
      const row = db
        .prepare('SELECT id, password_hash FROM users WHERE LOWER(email) = LOWER(?)')
        .get(input.email) as { id: string; password_hash: string } | undefined;

      if (!row || !verifyPassword(input.password, row.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signSessionToken(row.id);
      const user = getUserProfileById(row.id);
      res.json({ token, user });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid login payload' });
    }
  });

  app.post('/api/auth/guest', (_req, res) => {
    const user = getUserProfileById('demo-user');
    res.json({ token: 'demo-guest', user });
  });

  app.get('/api/auth/me', (req, res) => {
    const userId = resolveUserId(req);
    const user = getUserProfileById(userId);
    res.json({ user });
  });

  app.patch('/api/auth/language', (req, res) => {
    const userId = resolveUserId(req);
    const lang = z.enum(['en-IN', 'hi-IN', 'ta-IN', 'hinglish', 'tanglish']).safeParse(req.body?.language);
    if (!lang.success) {
      res.status(400).json({ error: 'Unsupported language code' });
      return;
    }
    db.prepare('UPDATE users SET preferred_language = ? WHERE id = ?').run(lang.data, userId);
    res.json({ user: getUserProfileById(userId) });
  });

  // Destinations & Search
  app.get('/api/destinations', (_req, res) => {
    res.json({ destinations: DESTINATIONS });
  });

  app.get('/api/search/transport', (req, res) => {
    const results = searchTransport({
      origin: typeof req.query.origin === 'string' ? req.query.origin : undefined,
      destination: typeof req.query.destination === 'string' ? req.query.destination : undefined,
      mode: (typeof req.query.mode === 'string' ? req.query.mode : 'all') as 'flight' | 'train' | 'bus' | 'local' | 'all',
      maxPriceInr: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      maxDurationMinutes: req.query.maxDuration ? Number(req.query.maxDuration) : undefined,
      departureWindow: (typeof req.query.departureWindow === 'string' ? req.query.departureWindow : 'all') as
        | 'morning'
        | 'afternoon'
        | 'evening'
        | 'night'
        | 'all',
      travelClass: typeof req.query.travelClass === 'string' ? req.query.travelClass : undefined,
      sortBy: (typeof req.query.sortBy === 'string' ? req.query.sortBy : 'price') as 'price' | 'duration' | 'convenience',
    });
    res.json({ results, isDemoData: true });
  });

  app.get('/api/search/stays', (req, res) => {
    const results = searchStays({
      destination: typeof req.query.destination === 'string' ? req.query.destination : undefined,
      maxPricePerNightInr: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      familyFriendly: req.query.familyFriendly === 'true',
      minRating: req.query.minRating ? Number(req.query.minRating) : undefined,
      amenity: typeof req.query.amenity === 'string' ? req.query.amenity : undefined,
    });
    res.json({ results, isDemoData: true });
  });

  app.get('/api/search/activities', (req, res) => {
    const results = searchActivities({
      destination: typeof req.query.destination === 'string' ? req.query.destination : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      familyFriendly: req.query.familyFriendly === 'true',
      maxPriceInr: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    });
    res.json({ results, isDemoData: true });
  });

  app.post('/api/compare', (req, res) => {
    try {
      const schema = z.object({
        category: z.enum(['transport', 'stays']),
        origin: z.string().optional(),
        destination: z.string().min(1),
        budgetInr: z.number().optional(),
        familyFriendly: z.boolean().optional(),
      });
      const input = schema.parse(req.body);
      res.json(compareOptions(input));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid compare request' });
    }
  });

  // Itineraries
  app.get('/api/itineraries', (req, res) => {
    const userId = resolveUserId(req);
    res.json({ itineraries: listItineraries(userId) });
  });

  app.post('/api/itineraries', (req, res) => {
    try {
      const userId = resolveUserId(req);
      const schema = z.object({
        origin: z.string().optional(),
        destination: z.string().min(1),
        startDate: z.string().optional(),
        daysCount: z.number().int().min(1).max(10).optional(),
        travellersCount: z.number().int().min(1).max(20).optional(),
        budgetInr: z.number().min(1000).optional(),
        familyFriendly: z.boolean().optional(),
        preferredTransportMode: z.enum(['least_cost', 'train', 'flight', 'bus']).optional(),
      });
      const input = schema.parse(req.body);
      const itinerary = createItinerary({ userId, ...input });
      res.status(201).json({ itinerary });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not create itinerary' });
    }
  });

  app.patch('/api/itineraries/:id', (req, res) => {
    try {
      const userId = resolveUserId(req);
      const schema = z.object({
        days: z.array(z.any()).optional(),
        budgetInr: z.number().min(1000).optional(),
        startDate: z.string().optional(),
        destination: z.string().optional(),
        addActivityTitle: z.string().optional(),
        dayIndex: z.number().int().min(0).optional(),
        transportMode: z.enum(['train', 'flight', 'bus']).optional(),
      });
      const input = schema.parse(req.body);
      const updated = updateItinerary(userId, req.params.id, input);
      if (!updated) {
        res.status(404).json({ error: 'Itinerary not found' });
        return;
      }
      res.json({ itinerary: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  // Bookings
  app.get('/api/bookings', (req, res) => {
    const userId = resolveUserId(req);
    res.json(getBookingStatus(userId));
  });

  app.post('/api/bookings', rateLimit('booking', 30, 60_000), (req, res) => {
    try {
      const userId = resolveUserId(req);
      const schema = z.object({
        tripId: z.string().optional(),
        itemType: z.enum(['transport', 'hotel', 'activity', 'package']),
        itemId: z.string().min(1),
        checkInOrDeparture: z.string().optional(),
        checkOutOrArrival: z.string().optional(),
        travellersCount: z.number().int().min(1).optional(),
        nights: z.number().int().min(1).optional(),
        consentAccepted: z.boolean(),
        overspendApproved: z.boolean().optional(),
        idempotencyKey: z.string().optional(),
        channel: z.string().optional(),
      });
      const input = schema.parse(req.body);
      const result = createBooking({ userId, ...input });
      res.status(result.requiresApproval ? 200 : 201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Booking failed' });
    }
  });

  app.post('/api/bookings/:ref/modify', rateLimit('booking', 30, 60_000), (req, res) => {
    try {
      const userId = resolveUserId(req);
      const schema = z.object({
        newCheckIn: z.string().optional(),
        newCheckOut: z.string().optional(),
        travellersCount: z.number().int().min(1).optional(),
        consentAccepted: z.boolean(),
      });
      const input = schema.parse(req.body);
      const result = modifyBooking({ userId, bookingIdOrRef: req.params.ref, ...input });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Modify failed' });
    }
  });

  app.post('/api/bookings/:ref/cancel', rateLimit('booking', 30, 60_000), (req, res) => {
    try {
      const userId = resolveUserId(req);
      const consentAccepted = Boolean(req.body?.consentAccepted);
      const result = cancelBooking({ userId, bookingIdOrRef: req.params.ref, consentAccepted });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cancellation failed' });
    }
  });

  // Budget
  app.get('/api/budget', (req, res) => {
    const userId = resolveUserId(req);
    const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : undefined;
    res.json({ budget: getBudgetSummary(userId, tripId) });
  });

  app.post('/api/budget/allocate', (req, res) => {
    const userId = resolveUserId(req);
    const budgetInr = Number(req.body?.budgetInr);
    const tripId = typeof req.body?.tripId === 'string' ? req.body.tripId : undefined;
    if (!Number.isFinite(budgetInr) || budgetInr < 1000) {
      res.status(400).json({ error: 'Minimum trip budget is ₹1,000.' });
      return;
    }
    if (tripId && tripId !== 'none') {
      db.prepare('UPDATE trips SET budget_inr = ? WHERE id = ? AND user_id = ?').run(budgetInr, tripId, userId);
    }
    res.json({ budget: getBudgetSummary(userId, tripId) });
  });

  // Group Travel
  app.get('/api/groups', (req, res) => {
    const userId = resolveUserId(req);
    res.json({ groups: listGroups(userId) });
  });

  app.post('/api/groups', (req, res) => {
    try {
      const userId = resolveUserId(req);
      const schema = z.object({
        name: z.string().min(2).max(80),
        destination: z.string().min(2),
        startDate: z.string().min(4),
        endDate: z.string().min(4),
        commonBudgetInr: z.number().min(2000),
        splitMode: z.enum(['equal', 'custom']),
        memberNames: z.array(z.string().min(1)).min(1).max(12),
      });
      const input = schema.parse(req.body);
      const group = createGroup({ userId, ...input });
      res.status(201).json({ group });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Group creation failed' });
    }
  });

  app.patch('/api/groups/:groupId/members/:memberId', (req, res) => {
    const userId = resolveUserId(req);
    const group = db
      .prepare('SELECT id FROM travel_groups WHERE id = ? AND owner_user_id = ?')
      .get(req.params.groupId, userId);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    const { shareInr, contributionInr, preferenceNote, settled } = req.body as {
      shareInr?: number;
      contributionInr?: number;
      preferenceNote?: string;
      settled?: boolean;
    };
    if (typeof shareInr === 'number') {
      db.prepare('UPDATE group_members SET share_inr = ? WHERE id = ? AND group_id = ?').run(
        Math.max(0, shareInr),
        req.params.memberId,
        req.params.groupId
      );
    }
    if (typeof contributionInr === 'number') {
      db.prepare('UPDATE group_members SET contribution_inr = ? WHERE id = ? AND group_id = ?').run(
        Math.max(0, contributionInr),
        req.params.memberId,
        req.params.groupId
      );
    }
    if (typeof preferenceNote === 'string') {
      db.prepare('UPDATE group_members SET preference_note = ? WHERE id = ? AND group_id = ?').run(
        preferenceNote.slice(0, 200),
        req.params.memberId,
        req.params.groupId
      );
    }
    if (typeof settled === 'boolean') {
      db.prepare('UPDATE group_members SET settled = ? WHERE id = ? AND group_id = ?').run(
        settled ? 1 : 0,
        req.params.memberId,
        req.params.groupId
      );
    }
    res.json({ groups: listGroups(userId) });
  });

  // Notifications
  app.get('/api/notifications', (req, res) => {
    const userId = resolveUserId(req);
    res.json({ notifications: listNotifications(userId) });
  });

  app.post('/api/notifications/:id/read', (req, res) => {
    const userId = resolveUserId(req);
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, userId);
    res.json({ notifications: listNotifications(userId) });
  });

  // AI Conversational Assistant
  app.post('/api/assistant', rateLimit('assistant', 45, 60_000), async (req, res) => {
    try {
      const userId = resolveUserId(req);
      const message = typeof req.body?.message === 'string' ? req.body.message : '';
      const language = (req.body?.language || 'en-IN') as LanguageCode;
      const history = Array.isArray(req.body?.history) ? req.body.history : [];
      const pendingApprovalItem = req.body?.pendingApprovalItem;
      const reply = await handleAssistantMessage({
        userId,
        message,
        language,
        history,
        pendingApprovalItem,
      });
      res.json(reply);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Assistant encountered an error',
      });
    }
  });

  // MCP Developer Console helper APIs & Official Streamable HTTP Endpoint (/mcp)
  app.get('/api/mcp/tools', (_req, res) => {
    res.json({
      endpoint: '/mcp',
      transport: 'Streamable HTTP (JSON-RPC 2.0)',
      tools: MCP_TOOL_CATALOG,
    });
  });

  app.post('/api/mcp/execute', rateLimit('mcp_console', 60, 60_000), (req, res) => {
    try {
      const userId = resolveUserId(req);
      const schema = z.object({
        toolName: z.string().min(1),
        args: z.record(z.string(), z.unknown()).default({}),
        callerType: z.enum(['mcp_http', 'developer_console', 'voice_agent']).optional().default('developer_console'),
      });
      const input = schema.parse(req.body);
      const started = Date.now();
      const result = executeMcpToolDirect(input.toolName, input.args, userId, input.callerType);
      res.json({
        status: 'success',
        executionTimeMs: Date.now() - started,
        result,
        logs: listMcpLogs(),
      });
    } catch (err) {
      res.status(400).json({
        status: 'error',
        error: err instanceof Error ? err.message : 'MCP execution failed',
        logs: listMcpLogs(),
      });
    }
  });

  app.get('/api/mcp/logs', (_req, res) => {
    res.json({ logs: listMcpLogs() });
  });

  // Official MCP Streamable HTTP endpoint for external AI agents
  app.post('/mcp', handleMcpHttpRequest);
  app.get('/mcp', (req, res) => {
    const accept = req.headers.accept || '';
    if (accept.includes('text/event-stream')) {
      void handleMcpHttpRequest(req, res);
      return;
    }
    res.json({
      name: 'voyageai-mcp-server',
      version: '1.0.0',
      transport: 'Streamable HTTP',
      endpoint: '/mcp',
      tools: MCP_TOOL_CATALOG.map((t) => t.name),
      instructions: 'Send JSON-RPC 2.0 POST requests (initialize, tools/list, tools/call) to /mcp.',
    });
  });

  // Vite dev middleware or production static assets
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VOYAGEAI full-stack server running on http://localhost:${PORT}`);
    console.log(`MCP Streamable HTTP endpoint ready at http://localhost:${PORT}/mcp`);
  });
}

void startServer();
