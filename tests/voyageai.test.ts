import test from 'node:test';
import assert from 'node:assert/strict';
import { initDatabase } from '../server/db';
import {
  cancelBooking,
  compareOptions,
  createBooking,
  createItinerary,
  getBudgetSummary,
  modifyBooking,
  searchStays,
  searchTransport,
  updateItinerary,
} from '../server/travelService';
import { handleAssistantMessage } from '../server/aiAssistant';
import { executeMcpToolDirect } from '../server/mcpServer';

initDatabase();

test('searchTransport finds cheapest train from Chennai to Bangalore', () => {
  const results = searchTransport({ origin: 'Chennai', destination: 'Bangalore', mode: 'train', sortBy: 'price' });
  assert.ok(results.length >= 2);
  assert.ok(results[0].priceInr <= results[1].priceInr);
});

test('searchStays filters family-friendly hotels in Ooty', () => {
  const stays = searchStays({ destination: 'Ooty', familyFriendly: true });
  assert.ok(stays.length >= 2);
  assert.ok(stays.every((s) => s.familyFriendly));
});

test('compareOptions attaches recommendation badges and suitability reasoning', () => {
  const cmp = compareOptions({ category: 'transport', origin: 'Chennai', destination: 'Bangalore' });
  assert.ok(cmp.recommendations.length > 0);
  assert.ok(cmp.recommendations[0].badges?.includes('Best Value'));
  assert.ok(Boolean(cmp.recommendations[0].reason));
});

test('createBooking enforces explicit consent, idempotency, modify, and refund lifecycle', () => {
  const preCheck = createBooking({
    userId: 'demo-user',
    itemType: 'hotel',
    itemId: 'htl-oot-1',
    nights: 2,
    consentAccepted: false,
  });
  assert.equal(preCheck.requiresApproval, true);
  assert.equal(preCheck.booking, undefined);

  const idemKey = `test-idem-${Date.now()}`;
  const confirmed = createBooking({
    userId: 'demo-user',
    itemType: 'hotel',
    itemId: 'htl-oot-1',
    nights: 2,
    consentAccepted: true,
    overspendApproved: true,
    idempotencyKey: idemKey,
  });
  assert.equal(confirmed.requiresApproval, false);
  assert.ok(confirmed.booking?.bookingRef.startsWith('VYG-'));

  const duplicate = createBooking({
    userId: 'demo-user',
    itemType: 'hotel',
    itemId: 'htl-oot-1',
    nights: 2,
    consentAccepted: true,
    overspendApproved: true,
    idempotencyKey: idemKey,
  });
  assert.equal(duplicate.duplicatePrevented, true);
  assert.equal(duplicate.booking?.bookingRef, confirmed.booking?.bookingRef);

  const modified = modifyBooking({
    userId: 'demo-user',
    bookingIdOrRef: confirmed.booking!.bookingRef,
    newCheckIn: '2026-12-28',
    newCheckOut: '2026-12-30',
    consentAccepted: true,
  });
  assert.equal(modified.booking?.status, 'Modified');

  const cancelled = cancelBooking({
    userId: 'demo-user',
    bookingIdOrRef: confirmed.booking!.bookingRef,
    consentAccepted: true,
  });
  assert.equal(cancelled.booking?.status, 'Refunded');
  assert.ok((cancelled.booking?.refundAmountInr || 0) > 0);
});

test('createItinerary & getBudgetSummary stay synchronized and include Train vs Aeroplane least-cost breakdown', () => {
  const itin = createItinerary({
    userId: 'demo-user',
    origin: 'Chennai',
    destination: 'Goa',
    daysCount: 5,
    travellersCount: 2,
    budgetInr: 15000,
  });
  assert.equal(itin.days.length, 5);
  assert.ok(itin.costBreakdown?.cheapestTrain);
  assert.ok(itin.costBreakdown?.cheapestFlight);
  assert.equal(itin.costBreakdown?.leastCostTransportMode, 'train');
  assert.equal(itin.costBreakdown?.selectedMode, 'train');
  assert.ok(
    (itin.costBreakdown?.leastPossibleTripCostInr || 0) <= (itin.costBreakdown?.flightTripTotalInr || Infinity)
  );
  assert.ok((itin.costBreakdown?.savingsWithLeastCostInr || 0) > 0);

  const switchedFlight = updateItinerary('demo-user', itin.id, { transportMode: 'flight' });
  assert.equal(switchedFlight?.costBreakdown?.selectedMode, 'flight');
  assert.ok((switchedFlight?.totalEstimatedCostInr || 0) > itin.totalEstimatedCostInr);

  const switchedTrain = updateItinerary('demo-user', itin.id, { transportMode: 'train' });
  assert.equal(switchedTrain?.costBreakdown?.selectedMode, 'train');
  assert.equal(switchedTrain?.totalEstimatedCostInr, itin.totalEstimatedCostInr);

  const budget = getBudgetSummary('demo-user', itin.tripId);
  assert.equal(budget.totalAllocatedInr, 15000);
});

test('multilingual assistant handles Tanglish/Hinglish, missing destination clarification, and train vs aeroplane least-cost requests', async () => {
  const clarify = await handleAssistantMessage({
    userId: 'demo-user',
    message: 'Plan a trip',
    language: 'en-IN',
  });
  assert.equal(clarify.clarificationNeeded, true);

  const tanglish = await handleAssistantMessage({
    userId: 'demo-user',
    message: 'Goa poganum 5 days under 15000',
    language: 'tanglish',
  });
  assert.equal(tanglish.clarificationNeeded, false);
  assert.equal(tanglish.extractedEntities.destination, 'Goa');

  const leastCostReply = await handleAssistantMessage({
    userId: 'demo-user',
    message: 'i want with transport cost also included in this suchas train and aeroplane and give the least cost',
    language: 'en-IN',
  });
  assert.equal(leastCostReply.clarificationNeeded, false);
  assert.equal(leastCostReply.preview?.type, 'itinerary');
  assert.match(leastCostReply.replyText, /Train/i);
  assert.match(leastCostReply.replyText, /Aeroplane/i);
  assert.match(leastCostReply.replyText, /least/i);
});

test('MCP tool direct execution logs and returns structured JSON', () => {
  const res = executeMcpToolDirect('get_budget', {}, 'demo-user', 'developer_console') as {
    totalAllocatedInr: number;
  };
  assert.ok(res.totalAllocatedInr > 0);
});

test('AI chatbot handles greetings, budget trip phrasing, and chat approve flows without falling through', async () => {
  const greeting = await handleAssistantMessage({
    userId: 'demo-user',
    message: 'Hello, what can you help me with?',
    language: 'en-IN',
  });
  assert.equal(greeting.intent, 'general_chat');
  assert.equal(greeting.clarificationNeeded, false);
  assert.ok(greeting.replyText.length > 20);

  const budgetTrip = await handleAssistantMessage({
    userId: 'demo-user',
    message: 'Plan a budget trip to Goa for 3 days',
    language: 'en-IN',
  });
  assert.equal(budgetTrip.intent, 'plan_trip');
  assert.equal(budgetTrip.extractedEntities.destination, 'Goa');
  assert.equal(budgetTrip.preview?.type, 'itinerary');

  const approveWithoutContext = await handleAssistantMessage({
    userId: 'demo-user',
    message: 'approve',
    language: 'en-IN',
  });
  assert.equal(approveWithoutContext.intent, 'confirm_booking');
  assert.equal(approveWithoutContext.stage, 'Approve');
  assert.notEqual(approveWithoutContext.preview?.type, 'itinerary');

  const approveWithContext = await handleAssistantMessage({
    userId: 'demo-user',
    message: 'approve',
    language: 'en-IN',
    pendingApprovalItem: {
      action: 'create',
      itemType: 'hotel',
      itemId: 'htl-oot-1',
      nights: 2,
      overspendApproved: true,
    },
  });
  assert.equal(approveWithContext.intent, 'confirm_booking');
  assert.equal(approveWithContext.stage, 'Verify');
  assert.equal(approveWithContext.preview?.type, 'booking_verified');

  const verifiedBooking = (approveWithContext.preview as { data?: { bookingRef?: string } })?.data;
  if (verifiedBooking?.bookingRef) {
    cancelBooking({
      userId: 'demo-user',
      bookingIdOrRef: verifiedBooking.bookingRef,
      consentAccepted: true,
    });
  }
});
