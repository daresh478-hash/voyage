import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AssistantActionPreview,
  AssistantReply,
  HotelOption,
  LanguageCode,
  NoScreensStage,
  PendingAssistantApprovalContext,
  TransportOption,
} from '../src/types/travel';
import {
  cancelBooking,
  compareOptions,
  createBooking,
  createGroup,
  createItinerary,
  getBudgetSummary,
  listBookings,
  listItineraries,
  modifyBooking,
  searchActivities,
  searchStays,
} from './travelService';
import { DESTINATIONS } from './db';

interface ParsedIntent {
  intent:
    | 'plan_trip'
    | 'search_transport'
    | 'search_stays'
    | 'search_activities'
    | 'compare'
    | 'show_bookings'
    | 'budget_check'
    | 'modify_booking'
    | 'cancel_booking'
    | 'group_trip'
    | 'confirm_booking'
    | 'general_chat'
    | 'clarification';
  origin?: string;
  destination?: string;
  days?: number;
  budgetInr?: number;
  travellers?: number;
  mode?: 'flight' | 'train' | 'bus' | 'local' | 'all';
  familyFriendly?: boolean;
  wantsLeastCost?: boolean;
  date?: string;
  missingFields: string[];
  detectedLanguage: LanguageCode;
  spokenAck?: string;
  assistantReply?: string;
}

let lastGeminiStatus = 'not_called_yet';

export function getGeminiDiagnostic(): string {
  return lastGeminiStatus;
}

const CITY_SYNONYMS: Array<{ city: string; keys: string[] }> = [
  { city: 'Goa', keys: ['goa', 'panaji', 'palolem', 'கோவா', 'गोवा'] },
  { city: 'Ooty', keys: ['ooty', 'udhagamandalam', 'ஊட்டி', 'ऊटी'] },
  { city: 'Chennai', keys: ['chennai', 'madras', 'சென்னை', 'चेन्नई'] },
  { city: 'Bangalore', keys: ['bangalore', 'bengaluru', 'blr', 'பெங்களூர்', 'बेंगलुरु'] },
  { city: 'Hyderabad', keys: ['hyderabad', 'hyd', 'ஹைதராபாத்', 'हैदराबाद'] },
  { city: 'Mumbai', keys: ['mumbai', 'bombay', 'மும்பை', 'मुंबई'] },
  { city: 'Delhi', keys: ['delhi', 'new delhi', 'டெல்லி', 'दिल्ली'] },
  { city: 'Kodaikanal', keys: ['kodaikanal', 'kodai', 'கொடைக்கானல்', 'कोडाइकनाल'] },
  { city: 'Pondicherry', keys: ['pondicherry', 'puducherry', 'pondy', 'புதுச்சேரி', 'பாண்டிச்சேரி', 'पुडुचेरी'] },
  { city: 'Kerala', keys: ['kerala', 'kochi', 'alleppey', 'munnar', 'கேரளா', 'केरल'] },
];

function detectLanguage(text: string, preferred: LanguageCode): LanguageCode {
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  const lower = text.toLowerCase();
  if (/\b(poganum|venum|evlo|epdi|nalla|irukka|saptu|enga|pasanga|nanbargal|chennai-la|vanakkam)\b/.test(lower)) {
    return 'tanglish';
  }
  if (/\b(chahiye|sasta|kitna|bacha|doston|jaana|ghumne|mera|karo|batao|paisa|rupaye|namaste)\b/.test(lower)) {
    return 'hinglish';
  }
  return preferred || 'en-IN';
}

function isPureGreetingOrGeneralHelp(lower: string): boolean {
  const greetingOnly =
    /^(?:hi|hello|hey|hii|namaste|vanakkam|good\s+(?:morning|afternoon|evening)|greetings|yo|sup)[\s!.,?]*$/i.test(
      lower.trim()
    );
  const capabilityQuestion =
    /\b(?:who are you|what can you do|how can you help|what can you help|help me|how does (?:this|voyageai) work|features|thanks|thank you)\b/i.test(
      lower
    );
  const hasExplicitAction =
    /\b(goa|ooty|chennai|bangalore|bengaluru|hyderabad|mumbai|delhi|kodaikanal|pondicherry|kerala|train|flight|aeroplane|airplane|bus|hotel|stay|booking|bookings|reschedule|cancel|approve|confirm|budget\s+remaining|remaining\s+budget)\b/i.test(
      lower
    );
  return greetingOnly || (capabilityQuestion && !hasExplicitAction);
}

function parseRuleBased(message: string, preferredLanguage: LanguageCode): ParsedIntent {
  const lower = message.toLowerCase();
  const detectedLanguage = detectLanguage(message, preferredLanguage);

  let origin: string | undefined;
  let destination: string | undefined;

  const fromToMatch = lower.match(/from\s+([a-z]+)\s+to\s+([a-z]+)/i);
  if (fromToMatch) {
    origin = CITY_SYNONYMS.find((c) => c.keys.some((k) => fromToMatch[1].includes(k)))?.city;
    destination = CITY_SYNONYMS.find((c) => c.keys.some((k) => fromToMatch[2].includes(k)))?.city;
  }

  if (!destination) {
    const mentionedCities = CITY_SYNONYMS.filter((c) => c.keys.some((k) => lower.includes(k))).map((c) => c.city);
    if (mentionedCities.length >= 2) {
      origin = origin || mentionedCities[0];
      destination = mentionedCities[1];
    } else if (mentionedCities.length === 1) {
      destination = mentionedCities[0];
    }
  }

  let days: number | undefined;
  const dayMatch = lower.match(/(\d+|one|two|three|four|five|six|seven|weekend)\s*(?:-\s*)?(?:days?|day|nights?|naal|din)/i);
  const wordNumbers: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    weekend: 3,
  };
  if (dayMatch) {
    const raw = dayMatch[1].toLowerCase();
    days = wordNumbers[raw] || Number(raw) || 3;
  } else if (lower.includes('weekend')) {
    days = 3;
  }

  let travellers: number | undefined;
  const paxMatch = lower.match(/(\d+|two|three|four|five|six)\s*(?:friends|people|travellers|travelers|pax|doston|nanbargal|adults|family)/i);
  if (paxMatch) {
    const raw = paxMatch[1].toLowerCase();
    travellers = (wordNumbers[raw] || Number(raw) || 2) + (lower.includes('with') && lower.includes('friends') ? 1 : 0);
  }

  let budgetInr: number | undefined;
  const budgetMatch = lower.match(/(?:₹|rs\.?|inr|under|budget|below|kam|ul)\s*([\d,]+)/i);
  if (budgetMatch) {
    const cleaned = Number(budgetMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(cleaned) && cleaned >= 300) budgetInr = cleaned;
  } else {
    const kMatch = lower.match(/(\d+)\s*k\b/i);
    if (kMatch) budgetInr = Number(kMatch[1]) * 1000;
  }

  const familyFriendly = /family|kids|parents|senior|குடும்ப|परिवार/.test(lower);
  const hasTrain = /train|rail|ரயில்|ट्रेन/.test(lower);
  const hasFlight = /flight|fly|plane|aeroplane|airplane|விமானம்|फ्लाइट/.test(lower);
  const hasBus = /bus|volvo|பேருந்து|बस/.test(lower);
  const wantsLeastCost =
    /least\s*cost|lowest\s*cost|minimum\s*cost|cheapest\s*(?:trip|total|overall|package|option|way)|with\s*transport\s*cost|transport\s*cost\s*(?:also\s*)?included|train\s*(?:and|vs|or)\s*(?:aeroplane|airplane|flight)|(?:aeroplane|airplane|flight)\s*(?:and|vs|or)\s*train/.test(
      lower
    );

  const mode: ParsedIntent['mode'] =
    hasTrain && hasFlight ? 'all' : hasTrain ? 'train' : hasFlight ? 'flight' : hasBus ? 'bus' : 'all';

  const isBudgetStatusQuery =
    /(?:remaining|left|spent|how much|check|show|my|what(?:'s| is))\s+(?:the\s+)?(?:trip\s+)?budget|budget\s+(?:remaining|left|status|check|alert|summary)|expenses?\b|kitna\s+(?:kharch|bacha|budget)|evlo\s+(?:budget|selavu|meedhi)/i.test(
      lower
    );

  let intent: ParsedIntent['intent'] = 'plan_trip';
  if (/\b(?:confirm|approve|approved|go ahead|book it|yes book|book now|confirm booking|proceed with booking)\b/.test(lower)) {
    intent = 'confirm_booking';
  } else if (/\b(?:reschedule|modify|change date|shift)\b/.test(lower)) {
    intent = 'modify_booking';
  } else if (/\b(?:cancel|refund)\b/.test(lower)) {
    intent = 'cancel_booking';
  } else if (isBudgetStatusQuery && !wantsLeastCost && !/\bplan\b/.test(lower)) {
    intent = 'budget_check';
  } else if (/my booking|upcoming booking|booking status|ticket|receipt/.test(lower)) {
    intent = 'show_bookings';
  } else if (isPureGreetingOrGeneralHelp(lower)) {
    intent = 'general_chat';
  } else if (/friend|group|split|doston|nanbargal/.test(lower)) {
    intent = 'group_trip';
  } else if (wantsLeastCost) {
    intent = 'plan_trip';
  } else if (/hotel|stay|resort|room|accommodation|தங்க|होटल/.test(lower)) {
    intent = 'search_stays';
  } else if (/train|flight|aeroplane|airplane|bus|cheapest|fastest|travel from|sasta/.test(lower)) {
    intent = 'search_transport';
  } else if (/compare|best option|which is better/.test(lower)) {
    intent = 'compare';
  } else if (/activity|activities|things to do|sightseeing/.test(lower)) {
    intent = 'search_activities';
  } else if (/plan|trip|itinerary|tour|poganum|jaana/.test(lower)) {
    intent = 'plan_trip';
  } else if (!destination) {
    intent = 'general_chat';
  }

  const missingFields: string[] = [];
  if (
    ['plan_trip', 'search_transport', 'search_stays', 'search_activities', 'compare', 'group_trip'].includes(intent) &&
    !destination &&
    !wantsLeastCost
  ) {
    missingFields.push('destination');
  }
  if (intent === 'search_transport' && !origin && destination) {
    origin = 'Chennai';
  }

  return {
    intent,
    origin,
    destination,
    days,
    budgetInr,
    travellers,
    mode,
    familyFriendly,
    wantsLeastCost,
    missingFields,
    detectedLanguage,
  };
}

async function parseWithGemini(
  message: string,
  preferredLanguage: LanguageCode,
  history: Array<{ role: string; text: string }>,
  pendingApprovalItem?: PendingAssistantApprovalContext
): Promise<{ parsed: ParsedIntent; usedGemini: boolean }> {
  const fallback = parseRuleBased(message, preferredLanguage);

  // Instant deterministic execution for unambiguous short approval confirmations in chat
  if (
    pendingApprovalItem &&
    /^(?:approve|confirm|yes|ok|okay|proceed|go ahead|confirm booking|approve booking)[\s!.]*$/i.test(
      message.trim()
    )
  ) {
    return {
      parsed: { ...fallback, intent: 'confirm_booking', missingFields: [] },
      usedGemini: false,
    };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    lastGeminiStatus = 'missing_api_key';
    return { parsed: fallback, usedGemini: false };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const recentContext = history
      .slice(-4)
      .map((h) => `${h.role}: ${h.text}`)
      .join('\n');

    const pendingContextNote = pendingApprovalItem
      ? `Pending approval item in session: ${JSON.stringify(pendingApprovalItem)}`
      : 'No pending approval item currently queued.';

    const promptText = `Conversation context:\n${recentContext || '(new chat)'}\n${pendingContextNote}\n\nLatest user message (${preferredLanguage}): "${message}"`;
    const systemInstruction =
      'You are VOYAGEAI conversational travel assistant & NLU router for Indian travellers. Respond accurately in English, Hindi, Tamil, Hinglish, or Tanglish. Supported destinations: Chennai, Bangalore, Hyderabad, Mumbai, Delhi, Goa, Ooty, Kodaikanal, Pondicherry, Kerala. Use intent="general_chat" for greetings, help/capability questions, or general Indian travel tips; use intent="confirm_booking" whenever the user says approve, confirm, yes book, or proceed; use intent="budget_check" ONLY when asking about remaining/spent budget (never for "plan a budget trip"). When intent="general_chat", provide a concise, helpful, natural assistantReply in the detected language. Never invent fake booking confirmation numbers.';

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        intent: {
          type: Type.STRING,
          description:
            'One of: plan_trip, search_transport, search_stays, search_activities, compare, show_bookings, budget_check, modify_booking, cancel_booking, group_trip, confirm_booking, general_chat, clarification',
        },
        origin: { type: Type.STRING },
        destination: { type: Type.STRING },
        days: { type: Type.INTEGER },
        budgetInr: { type: Type.INTEGER },
        travellers: { type: Type.INTEGER },
        mode: { type: Type.STRING },
        familyFriendly: { type: Type.BOOLEAN },
        detectedLanguage: { type: Type.STRING },
        spokenAck: { type: Type.STRING },
        assistantReply: { type: Type.STRING },
      },
      required: ['intent'],
    };

    let response;
    let activeModel = 'gemini-4-hydrogen';
    try {
      response = await ai.models.generateContent({
        model: activeModel,
        contents: promptText,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
    } catch (primaryErr) {
      const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (/503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(primaryMsg)) {
        activeModel = 'gemini-3.1-flash-lite';
        response = await ai.models.generateContent({
          model: activeModel,
          contents: promptText,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
      } else {
        throw primaryErr;
      }
    }

    const rawText = (response.text ?? '{}').trim();
    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const data = JSON.parse(cleanedJson) as Partial<ParsedIntent>;
    lastGeminiStatus = activeModel === 'gemini-4-hydrogen' ? 'ok' : `ok (${activeModel})`;

    const resolvedIntent: ParsedIntent['intent'] =
      fallback.intent === 'confirm_booking'
        ? 'confirm_booking'
        : fallback.wantsLeastCost
        ? 'plan_trip'
        : (data.intent as ParsedIntent['intent']) || fallback.intent;

    const resolvedDest = data.destination || fallback.destination;
    const needsDest =
      ['plan_trip', 'search_transport', 'search_stays', 'search_activities', 'compare', 'group_trip'].includes(
        resolvedIntent
      ) &&
      !resolvedDest &&
      !fallback.wantsLeastCost;

    return {
      usedGemini: true,
      parsed: {
        intent: resolvedIntent,
        origin: data.origin || fallback.origin,
        destination: resolvedDest,
        days: data.days || fallback.days,
        budgetInr: data.budgetInr || fallback.budgetInr,
        travellers: data.travellers || fallback.travellers,
        mode: fallback.wantsLeastCost && fallback.mode === 'all' ? 'all' : (data.mode as ParsedIntent['mode']) || fallback.mode,
        familyFriendly: data.familyFriendly ?? fallback.familyFriendly,
        wantsLeastCost: fallback.wantsLeastCost,
        missingFields: needsDest ? ['destination'] : [],
        detectedLanguage: (data.detectedLanguage as LanguageCode) || fallback.detectedLanguage,
        spokenAck: data.spokenAck,
        assistantReply: data.assistantReply,
      },
    };
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : String(err);
    lastGeminiStatus = `fallback: ${errMessage.slice(0, 140)}`;
    console.warn('Gemini NLU unavailable, falling back to deterministic travel NLU:', errMessage);
    return { parsed: fallback, usedGemini: false };
  }
}

function localizeGreetingPrefix(lang: LanguageCode): string {
  switch (lang) {
    case 'hi-IN':
      return 'बिलकुल! ';
    case 'ta-IN':
      return 'நிச்சயமாக! ';
    case 'hinglish':
      return 'Bilkul! ';
    case 'tanglish':
      return 'Kandippa! ';
    default:
      return '';
  }
}

function buildGeneralChatFallback(lang: LanguageCode): string {
  switch (lang) {
    case 'hi-IN':
      return 'नमस्ते! मैं VOYAGE AI असिस्टेंट हूँ। मैं आपके लिए भारत के प्रमुख शहरों (गोवा, ऊटी, केरल, पुडुचेरी, कोडाइकनाल, दिल्ली, चेन्नई, बेंगलुरु, हैदराबाद, मुंबई) की यात्रा की योजना बना सकता हूँ, ट्रेन बनाम फ्लाइट की सबसे कम लागत तुलना कर सकता हूँ, होटल खोज सकता हूँ और आपकी सहमति से बुकिंग भी कर सकता हूँ।';
    case 'ta-IN':
      return 'வணக்கம்! நான் VOYAGE AI உதவியாளர். கோவா, ஊட்டி, கேரளா, புதுச்சேரி, கொடைக்கானல் உள்ளிட்ட நகரங்களுக்கு ரயில் vs விமானம் குறைந்த செலவு ஒப்பீட்டுடன் பயணத் திட்டம், ஹோட்டல் தேடல், பட்ஜெட் கண்காணிப்பு மற்றும் உங்கள் அனுமதியுடன் முன்பதிவு செய்ய உதவுவேன்.';
    case 'hinglish':
      return 'Namaste! Main VOYAGE AI hoon. Aap mujhe apna destination, days aur budget batayein — main train vs aeroplane least-cost itinerary, family-friendly stays, group trip split, aur explicit approval ke saath booking kar sakta hoon!';
    case 'tanglish':
      return 'Vanakkam! Naan VOYAGE AI Assistant. Ungal destination, days, budget sollunga — train vs flight least-cost itinerary, family hotels, budget check, booking approval ellame pannidalam!';
    default:
      return 'Namaste! I am VOYAGE AI, your conversational Indian travel planner. Ask me to plan a trip with Train vs Aeroplane least-cost comparison, search family-friendly stays, compare routes, check your remaining ₹ budget, split a group trip, or approve/reschedule/cancel a booking.';
  }
}

export async function handleAssistantMessage(params: {
  userId: string;
  message: string;
  language: LanguageCode;
  history?: Array<{ role: string; text: string }>;
  pendingApprovalItem?: PendingAssistantApprovalContext;
}): Promise<AssistantReply> {
  const cleanMessage = params.message.trim();
  if (!cleanMessage) {
    return {
      replyText: 'I did not catch that clearly. Please speak or type your destination, dates, or travel question.',
      spokenText: 'I did not catch that clearly. Please tell me where you would like to travel.',
      languageUsed: params.language,
      intent: 'clarification',
      stage: 'Understand',
      clarificationNeeded: true,
      missingFields: ['destination'],
      extractedEntities: {},
      suggestedFollowUps: [
        'Plan a five-day trip to Goa under ₹15,000.',
        'Find the cheapest train from Chennai to Bangalore.',
        'Find a family-friendly hotel in Ooty.',
      ],
      engine: 'rule_based_fallback',
    };
  }

  const { parsed, usedGemini } = await parseWithGemini(
    cleanMessage,
    params.language,
    params.history || [],
    params.pendingApprovalItem
  );
  const lang = parsed.detectedLanguage || params.language;
  const prefix = localizeGreetingPrefix(lang);
  const engine: AssistantReply['engine'] = usedGemini ? 'gemini' : 'rule_based_fallback';

  // Conversational general chat / greeting / Q&A
  if (parsed.intent === 'general_chat') {
    const text = parsed.assistantReply?.trim() || buildGeneralChatFallback(lang);
    return {
      replyText: text,
      spokenText: parsed.spokenAck?.trim() || text,
      languageUsed: lang,
      intent: 'general_chat',
      stage: 'Understand',
      clarificationNeeded: false,
      missingFields: [],
      extractedEntities: {
        origin: parsed.origin,
        destination: parsed.destination,
      },
      suggestedFollowUps: [
        'Plan a five-day trip to Goa under ₹15,000.',
        'Find the cheapest train from Chennai to Bangalore.',
        'Find a family-friendly hotel in Ooty.',
        'Show my upcoming bookings.',
      ],
      engine,
    };
  }

  // Clarification check when destination is completely missing for discovery/planning
  if (parsed.missingFields.includes('destination')) {
    const supportedList = DESTINATIONS.slice(0, 6)
      .map((d) => d.name)
      .join(', ');
    const text =
      parsed.assistantReply?.trim() ||
      `${prefix}I can plan that right away. Which destination are you thinking of—for example ${supportedList}—and how many days and budget in ₹ should I plan for?`;
    return {
      replyText: text,
      spokenText: parsed.spokenAck?.trim() || text,
      languageUsed: lang,
      intent: 'clarification',
      stage: 'Understand',
      clarificationNeeded: true,
      missingFields: ['destination', 'dates', 'budget'],
      extractedEntities: {
        origin: parsed.origin,
        days: parsed.days,
        budgetInr: parsed.budgetInr,
        travellers: parsed.travellers,
      },
      suggestedFollowUps: [
        'Plan a five-day trip to Goa under ₹15,000.',
        'Find a family-friendly hotel in Ooty.',
        'Plan a weekend trip to Pondicherry.',
      ],
      engine,
    };
  }

  let stage: NoScreensStage = 'Discover';
  let replyText = '';
  let spokenText = '';
  let preview: AssistantActionPreview | undefined;
  let suggestedFollowUps: string[] = [];

  if (parsed.intent === 'confirm_booking') {
    const pending = params.pendingApprovalItem;

    if (pending?.action === 'modify' && pending.bookingIdOrRef) {
      const modRes = modifyBooking({
        userId: params.userId,
        bookingIdOrRef: pending.bookingIdOrRef,
        newCheckIn: pending.newCheckIn,
        newCheckOut: pending.newCheckOut,
        consentAccepted: true,
      });
      stage = 'Verify';
      replyText = `${prefix}Approved and rescheduled! ${modRes.message}`;
      spokenText = replyText;
      preview = modRes.booking ? { type: 'booking_verified', payload: modRes.booking } : undefined;
      suggestedFollowUps = ['Show my upcoming bookings.', 'How much budget is remaining?'];
    } else if (pending?.action === 'cancel' && pending.bookingIdOrRef) {
      const canRes = cancelBooking({
        userId: params.userId,
        bookingIdOrRef: pending.bookingIdOrRef,
        consentAccepted: true,
      });
      stage = 'Verify';
      replyText = `${prefix}Approved! ${canRes.message}`;
      spokenText = replyText;
      preview = canRes.booking ? { type: 'booking_verified', payload: canRes.booking } : undefined;
      suggestedFollowUps = ['Show my upcoming bookings.', 'Plan a weekend trip to Ooty.'];
    } else if (pending?.itemType && pending?.itemId) {
      const result = createBooking({
        userId: params.userId,
        itemType: pending.itemType,
        itemId: pending.itemId,
        nights: pending.nights || 2,
        travellersCount: pending.travellersCount || 2,
        consentAccepted: true,
        overspendApproved: Boolean(pending.overspendApproved),
        channel: 'voice_assistant',
      });

      if (result.requiresBudgetOverride) {
        stage = 'Approve';
        replyText = `${prefix}${result.message} Tap "Open Consent & Override Modal" below to confirm the budget override and complete verification.`;
        spokenText = result.message;
        preview = {
          type: 'comparison',
          payload: {
            category: pending.itemType === 'hotel' ? 'stays' : 'transport',
            items: compareOptions({
              category: pending.itemType === 'hotel' ? 'stays' : 'transport',
              destination: listItineraries(params.userId)[0]?.destination || 'Goa',
              origin: listItineraries(params.userId)[0]?.origin || 'Chennai',
            }).recommendations.slice(0, 2),
          },
        };
        suggestedFollowUps = ['How much budget is remaining?', 'Show my upcoming bookings.'];
      } else {
        stage = 'Verify';
        replyText = result.booking
          ? `${prefix}Verified and confirmed! Booking reference ${result.booking.bookingRef} with ${result.booking.providerName} for ₹${result.booking.amountInr.toLocaleString('en-IN')} (${result.booking.transactionId}).`
          : result.message;
        spokenText = replyText;
        preview = result.booking ? { type: 'booking_verified', payload: result.booking } : undefined;
        suggestedFollowUps = ['Show my upcoming bookings.', 'How much budget is remaining?'];
      }
    } else {
      // No explicit pending item passed — check active itinerary transport or stays so user can approve in 1 click
      const latestItin = listItineraries(params.userId)[0];
      if (latestItin) {
        const cmp = compareOptions({
          category: 'transport',
          origin: latestItin.origin,
          destination: latestItin.destination,
          budgetInr: latestItin.budgetInr,
        });
        stage = 'Approve';
        replyText = `${prefix}Please select which option from your ${latestItin.origin} → ${latestItin.destination} plan you want to approve and confirm below so we can verify your terms and cancellation policy before booking.`;
        spokenText = `Please select an option below and tap Request Booking Approval to review terms and confirm.`;
        preview = { type: 'comparison', payload: { category: 'transport', items: cmp.recommendations.slice(0, 3) } };
        suggestedFollowUps = [
          `Find a family-friendly hotel in ${latestItin.destination}`,
          'Show my upcoming bookings.',
        ];
      } else {
        stage = 'Approve';
        replyText = `${prefix}There is no pending item selected yet. Search a train, flight, or hotel first—or tap "Request Booking Approval" on any recommended option to verify and confirm.`;
        spokenText = replyText;
        suggestedFollowUps = [
          'Find the cheapest train from Chennai to Bangalore.',
          'Find a family-friendly hotel in Ooty.',
          'Show my upcoming bookings.',
        ];
      }
    }
  } else if (parsed.intent === 'budget_check') {
    const budget = getBudgetSummary(params.userId);
    stage = 'Manage';
    replyText = `${prefix}For "${budget.tripTitle}", your allocated budget is ₹${budget.totalAllocatedInr.toLocaleString('en-IN')}. Confirmed spend is ₹${budget.confirmedExpensesInr.toLocaleString('en-IN')}, leaving ₹${budget.remainingBudgetInr.toLocaleString('en-IN')} remaining.${budget.overspendingAlert ? ` Alert: projected costs exceed budget by ₹${budget.overspendAmountInr.toLocaleString('en-IN')}.` : ''}`;
    spokenText = replyText;
    preview = { type: 'budget', payload: budget };
    suggestedFollowUps = [
      'Show my upcoming bookings.',
      'Find a budget-friendly hotel in Goa.',
    ];
  } else if (parsed.intent === 'show_bookings') {
    const bookings = listBookings(params.userId);
    stage = 'Verify';
    if (bookings.length === 0) {
      replyText = `${prefix}You have no confirmed bookings yet. Would you like me to search stays or trains first?`;
    } else {
      const latest = bookings[0];
      replyText = `${prefix}You have ${bookings.length} booking(s) on file. Latest: ${latest.bookingRef} (${latest.status}) with ${latest.providerName} in ${latest.destination} for ₹${latest.amountInr.toLocaleString('en-IN')} (${latest.checkInOrDeparture} to ${latest.checkOutOrArrival}).`;
    }
    spokenText = replyText;
    preview = { type: 'bookings_list', payload: bookings };
    suggestedFollowUps = ['Reschedule my hotel booking.', 'How much budget is remaining?'];
  } else if (parsed.intent === 'modify_booking') {
    const bookings = listBookings(params.userId).filter((b) => b.status !== 'Cancelled' && b.status !== 'Refunded');
    stage = 'Manage';
    if (bookings.length === 0) {
      replyText = `${prefix}There are no active bookings available to reschedule right now.`;
      spokenText = replyText;
    } else {
      const target = bookings[0];
      replyText = `${prefix}Ready to reschedule ${target.providerName} (${target.bookingRef}, currently ${target.checkInOrDeparture} to ${target.checkOutOrArrival}). Policy: ${target.cancellationPolicy}. Tap "Approve Reschedule" below (or say "Approve") to apply the change.`;
      spokenText = `Ready to reschedule ${target.providerName}, reference ${target.bookingRef}. Please review the dates and approve to apply the modification.`;
      preview = {
        type: 'booking_approval',
        payload: {
          action: 'modify',
          booking: target,
          suggestedNewCheckIn: '2026-12-20',
          suggestedNewCheckOut: '2026-12-22',
        },
      };
    }
    suggestedFollowUps = ['Approve reschedule', 'Show my upcoming bookings.', 'How much budget is remaining?'];
  } else if (parsed.intent === 'cancel_booking') {
    const bookings = listBookings(params.userId).filter((b) => b.status !== 'Cancelled' && b.status !== 'Refunded');
    stage = 'Manage';
    if (bookings.length === 0) {
      replyText = `${prefix}No active bookings found to cancel.`;
      spokenText = replyText;
    } else {
      const target = bookings[0];
      replyText = `${prefix}Before cancelling ${target.providerName} (${target.bookingRef}), please review terms: ${target.cancellationPolicy}. Tap "Approve Cancellation" below (or say "Approve") to process your simulated refund.`;
      spokenText = `Before cancelling ${target.providerName}, please confirm explicitly after reviewing the cancellation policy.`;
      preview = {
        type: 'booking_approval',
        payload: { action: 'cancel', booking: target },
      };
    }
    suggestedFollowUps = ['Approve cancellation', 'Show my upcoming bookings.', 'Plan a weekend trip to Ooty.'];
  } else if (parsed.intent === 'group_trip') {
    const destination = parsed.destination || 'Ooty';
    const travellers = parsed.travellers || 4;
    const budget = parsed.budgetInr || travellers * 6000;
    const group = createGroup({
      userId: params.userId,
      name: `${destination} Friends Getaway (${travellers} pax)`,
      destination,
      startDate: '2026-12-26',
      endDate: '2026-12-28',
      commonBudgetInr: budget,
      splitMode: 'equal',
      memberNames: Array.from({ length: travellers }, (_, i) => (i === 0 ? 'You' : `Friend ${i}`)),
    });
    const itinerary = createItinerary({
      userId: params.userId,
      origin: parsed.origin || 'Bangalore',
      destination,
      daysCount: parsed.days || 3,
      travellersCount: travellers,
      budgetInr: budget,
      familyFriendly: true,
    });
    stage = 'Plan';
    replyText = `${prefix}Created "${group.name}" with equal split at ₹${Math.round(budget / travellers).toLocaleString('en-IN')} per person! ${group.groupRecommendation}`;
    spokenText = replyText;
    preview = { type: 'itinerary', payload: itinerary };
    suggestedFollowUps = ['How much budget is remaining?', 'Compare train vs aeroplane from Bangalore to Ooty'];
  } else if (parsed.intent === 'search_transport' || parsed.intent === 'compare') {
    const origin = parsed.origin || 'Chennai';
    const destination = parsed.destination || 'Bangalore';
    const cmp = compareOptions({
      category: 'transport',
      origin,
      destination,
      budgetInr: parsed.budgetInr,
    });
    const allRecs = cmp.recommendations as TransportOption[];
    const items = allRecs.filter((r) => !parsed.mode || parsed.mode === 'all' || r.mode === parsed.mode);
    const list = items.length > 0 ? items : allRecs;
    const trainOpt = [...allRecs].filter((r) => r.mode === 'train').sort((a, b) => a.priceInr - b.priceInr)[0];
    const flightOpt = [...allRecs].filter((r) => r.mode === 'flight').sort((a, b) => a.priceInr - b.priceInr)[0];
    stage = 'Compare';
    if (list.length === 0) {
      replyText = `${prefix}No direct demo routes found from ${origin} to ${destination}. Try Chennai to Bangalore, Chennai to Goa, or Bangalore to Ooty.`;
      spokenText = replyText;
    } else {
      const top = list[0];
      const compareLine =
        trainOpt && flightOpt
          ? ` Cheapest Train: ${trainOpt.provider} at ₹${trainOpt.priceInr.toLocaleString('en-IN')}/person (${trainOpt.priceInr <= flightOpt.priceInr ? 'Least Cost' : ''}). Cheapest Aeroplane: ${flightOpt.provider} at ₹${flightOpt.priceInr.toLocaleString('en-IN')}/person.`
          : '';
      replyText = `${prefix}${cmp.summaryExplanation}${compareLine} Top pick: ${top.provider} (${top.routeCode}) departing ${top.departureTime} for ₹${top.priceInr.toLocaleString('en-IN')}. ${top.reason}`;
      spokenText = `I found ${list.length} options from ${origin} to ${destination}.${compareLine} Best overall pick is ${top.provider} at ₹${top.priceInr}.`;
      preview = { type: 'comparison', payload: { category: 'transport', items: list } };
    }
    suggestedFollowUps = [
      `Plan a 3-day trip to ${destination} with least cost`,
      `Find a family-friendly hotel in ${destination}`,
    ];
  } else if (parsed.intent === 'search_stays') {
    const destination = parsed.destination || 'Ooty';
    const cmp = compareOptions({
      category: 'stays',
      destination,
      familyFriendly: parsed.familyFriendly,
    });
    const stays = cmp.recommendations as HotelOption[];
    stage = 'Compare';
    if (stays.length === 0) {
      replyText = `${prefix}No demo stays matched your criteria in ${destination}.`;
      spokenText = replyText;
    } else {
      const top = stays[0];
      replyText = `${prefix}${cmp.summaryExplanation} Top recommendation: ${top.name} in ${top.area} at ₹${top.pricePerNightInr.toLocaleString('en-IN')}/night (rated ${top.rating}/5). ${top.reason}`;
      spokenText = `In ${destination}, I recommend ${top.name} at ₹${top.pricePerNightInr} per night. ${top.cancellationPolicy}. Tap Request Booking Approval to book when ready.`;
      preview = { type: 'comparison', payload: { category: 'stays', items: stays } };
    }
    suggestedFollowUps = [
      `Plan a 3-day trip to ${destination}`,
      'How much budget is remaining?',
    ];
  } else if (parsed.intent === 'search_activities') {
    const destination = parsed.destination || 'Goa';
    const acts = searchActivities({ destination, familyFriendly: parsed.familyFriendly });
    stage = 'Discover';
    replyText = `${prefix}Found ${acts.length} curated activities in ${destination}: ${acts.map((a) => `${a.title} (₹${a.priceInr})`).join(', ')}.`;
    spokenText = replyText;
    suggestedFollowUps = [`Plan a trip to ${destination}`, `Find stays in ${destination}`];
  } else {
    // plan_trip — always includes Train vs Aeroplane transport comparison & Least Cost total
    const latestItin = listItineraries(params.userId)[0];
    const destination = parsed.destination || latestItin?.destination || 'Goa';
    const origin = parsed.origin || latestItin?.origin || 'Chennai';
    const days = parsed.days || (parsed.destination ? (destination === 'Goa' ? 5 : 3) : latestItin?.daysCount || 5);
    const travellers = parsed.travellers || (!parsed.destination && latestItin?.travellersCount) || 2;
    const budgetInr = parsed.budgetInr || (!parsed.destination && latestItin?.budgetInr) || 15000;
    const preferredTransportMode =
      parsed.mode === 'flight' && !parsed.wantsLeastCost
        ? 'flight'
        : parsed.mode === 'bus' && !parsed.wantsLeastCost
        ? 'bus'
        : parsed.mode === 'train' && !parsed.wantsLeastCost
        ? 'train'
        : 'least_cost';

    const itinerary = createItinerary({
      userId: params.userId,
      origin,
      destination,
      daysCount: days,
      travellersCount: travellers,
      budgetInr,
      familyFriendly: parsed.familyFriendly,
      preferredTransportMode,
    });
    stage = 'Plan';
    const cb = itinerary.costBreakdown;
    const withinBudget = itinerary.totalEstimatedCostInr <= budgetInr;
    const trainInfo = cb?.cheapestTrain
      ? `Train (${cb.cheapestTrain.provider}): ₹${cb.cheapestTrain.totalForGroupRoundTripInr.toLocaleString('en-IN')} round-trip (₹${cb.cheapestTrain.oneWayPerPersonInr.toLocaleString('en-IN')}/person one-way)`
      : 'Train route included';
    const flightInfo = cb?.cheapestFlight
      ? `Aeroplane (${cb.cheapestFlight.provider}): ₹${cb.cheapestFlight.totalForGroupRoundTripInr.toLocaleString('en-IN')} round-trip (₹${cb.cheapestFlight.oneWayPerPersonInr.toLocaleString('en-IN')}/person one-way)`
      : 'Aeroplane option compared';
    const stayFoodInfo = cb
      ? `Stay ₹${cb.stayCostInr.toLocaleString('en-IN')} + Food/Activities ₹${cb.foodAndActivitiesCostInr.toLocaleString('en-IN')}`
      : itinerary.hotelSummary;
    const leastModeName = cb?.leastCostTransportMode === 'flight' ? 'Aeroplane' : cb?.leastCostTransportMode === 'bus' ? 'Bus' : 'Train';
    const savingsNote =
      cb && cb.savingsWithLeastCostInr > 0
        ? ` Choosing ${leastModeName} gives the least total cost of ₹${cb.leastPossibleTripCostInr.toLocaleString('en-IN')} — saving ₹${cb.savingsWithLeastCostInr.toLocaleString('en-IN')} compared to flying (₹${cb.flightTripTotalInr?.toLocaleString('en-IN')}).`
        : '';

    replyText = `${prefix}Planned a ${days}-day ${destination} trip from ${origin} for ${travellers} traveller(s) with full transport cost included (${withinBudget ? 'within' : 'near'} ₹${budgetInr.toLocaleString('en-IN')} budget). ${trainInfo} vs ${flightInfo}. ${stayFoodInfo}.${savingsNote}`;
    spokenText = `Your ${days}-day ${destination} trip from ${origin} with transport included has a least cost of ₹${itinerary.totalEstimatedCostInr.toLocaleString('en-IN')} using ${leastModeName}.${cb && cb.savingsWithLeastCostInr > 0 ? ` That saves ₹${cb.savingsWithLeastCostInr.toLocaleString('en-IN')} compared to taking an aeroplane.` : ''}`;
    preview = { type: 'itinerary', payload: itinerary };
    suggestedFollowUps = [
      `Compare train vs aeroplane from ${origin} to ${destination}`,
      `Find a family-friendly hotel in ${destination}`,
      'How much budget is remaining?',
    ];
  }

  return {
    replyText,
    spokenText,
    languageUsed: lang,
    intent: parsed.intent,
    stage,
    clarificationNeeded: false,
    missingFields: [],
    extractedEntities: {
      origin: parsed.origin,
      destination: parsed.destination,
      days: parsed.days,
      budgetInr: parsed.budgetInr,
      travellers: parsed.travellers,
      mode: parsed.mode,
      familyFriendly: parsed.familyFriendly,
    },
    suggestedFollowUps,
    preview,
    engine,
  };
}
