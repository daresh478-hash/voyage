import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  Volume2,
} from 'lucide-react';
import type {
  AssistantReply,
  BookingRecord,
  BudgetSummary,
  HotelOption,
  ItineraryRecord,
  LanguageCode,
  NoScreensStage,
  PendingAssistantApprovalContext,
  TransportOption,
} from '../types/travel';
import { api } from '../lib/api';
import {
  getSpeechRecognitionCtor,
  mapLanguageToBcp47,
  mapSpeechError,
  speakText,
  stopSpeaking,
} from '../lib/voice';
import { VoiceWaveform } from './VoiceWaveform';
import type { PendingBookingPreview } from './BookingApprovalModal';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reply?: AssistantReply;
  timestamp: string;
}

interface VoiceAssistantViewProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  noScreensMode: boolean;
  onToggleNoScreens: (v: boolean) => void;
  queuedCommand: string | null;
  onClearQueuedCommand: () => void;
  onRequestBookingApproval: (preview: PendingBookingPreview) => void;
  onQuickModifyBooking: (
    booking: BookingRecord,
    newCheckIn: string,
    newCheckOut: string
  ) => Promise<BookingRecord | null>;
  onQuickCancelBooking: (booking: BookingRecord) => Promise<BookingRecord | null>;
  lastVerifiedBooking?: BookingRecord | null;
  onDataMutated: () => void;
}

const NO_SCREENS_STAGES: NoScreensStage[] = [
  'Understand',
  'Discover',
  'Compare',
  'Plan',
  'Approve',
  'Book',
  'Verify',
  'Manage',
];

function extractPendingContextFromReply(
  reply: AssistantReply
): PendingAssistantApprovalContext | null {
  if (!reply.preview) return null;

  if (reply.preview.type === 'booking_verified') {
    return null;
  }

  if (reply.preview.type === 'booking_approval') {
    const payload = reply.preview.payload as {
      action: 'modify' | 'cancel';
      booking: BookingRecord;
      suggestedNewCheckIn?: string;
      suggestedNewCheckOut?: string;
    };
    return {
      action: payload.action,
      bookingIdOrRef: payload.booking.bookingRef,
      newCheckIn: payload.suggestedNewCheckIn,
      newCheckOut: payload.suggestedNewCheckOut,
    };
  }

  if (reply.preview.type === 'comparison') {
    const payload = reply.preview.payload as {
      category: 'transport' | 'stays';
      items: Array<TransportOption | HotelOption>;
    };
    const first = payload.items?.[0];
    if (!first) return null;
    return {
      action: 'create',
      itemType: payload.category === 'stays' ? 'hotel' : 'transport',
      itemId: first.id,
      nights: 2,
      travellersCount: 2,
    };
  }

  if (reply.preview.type === 'itinerary') {
    const itin = reply.preview.payload as ItineraryRecord;
    const targetTransport =
      itin.costBreakdown?.selectedMode === 'flight'
        ? itin.costBreakdown.cheapestFlight
        : itin.costBreakdown?.cheapestTrain || itin.costBreakdown?.cheapestFlight;
    if (!targetTransport) return null;
    return {
      action: 'create',
      itemType: 'transport',
      itemId: targetTransport.id,
      nights: Math.max(1, itin.daysCount - 1),
      travellersCount: itin.travellersCount,
    };
  }

  return null;
}

export function VoiceAssistantView({
  language,
  onChangeLanguage,
  noScreensMode,
  onToggleNoScreens,
  queuedCommand,
  onClearQueuedCommand,
  onRequestBookingApproval,
  onQuickModifyBooking,
  onQuickCancelBooking,
  lastVerifiedBooking,
  onDataMutated,
}: VoiceAssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      text: 'Namaste! I am VOYAGE AI Assistant. Ask me anything or say a command in English, Hindi, Tamil, Hinglish, or Tanglish to plan least-cost trips, compare trains vs aeroplanes, find family hotels, check budgets, or approve bookings.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<NoScreensStage>('Understand');
  const [mcpDemoLog, setMcpDemoLog] = useState<string | null>(null);
  const [pendingApprovalContext, setPendingApprovalContext] =
    useState<PendingAssistantApprovalContext | null>(null);
  const [resolvedApprovals, setResolvedApprovals] = useState<Record<string, string>>({});
  const [busyApprovalMsgId, setBusyApprovalMsgId] = useState<string | null>(null);

  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const lastVerifiedIdRef = useRef<string | null>(null);

  const speechSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  useEffect(() => {
    if (!lastVerifiedBooking || lastVerifiedBooking.id === lastVerifiedIdRef.current) return;
    lastVerifiedIdRef.current = lastVerifiedBooking.id;
    setActiveStage('Verify');
    setPendingApprovalContext(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `verified-${lastVerifiedBooking.id}-${Date.now()}`,
        role: 'assistant',
        text: `Approved & Verified! Booking ${lastVerifiedBooking.bookingRef} with ${lastVerifiedBooking.providerName} for ₹${lastVerifiedBooking.amountInr.toLocaleString('en-IN')} (${lastVerifiedBooking.transactionId}).`,
        reply: {
          replyText: '',
          spokenText: '',
          languageUsed: language,
          intent: 'confirm_booking',
          stage: 'Verify',
          clarificationNeeded: false,
          missingFields: [],
          extractedEntities: {},
          suggestedFollowUps: ['Show my upcoming bookings.', 'How much budget is remaining?'],
          preview: { type: 'booking_verified', payload: lastVerifiedBooking },
          engine: 'rule_based_fallback',
        },
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, [lastVerifiedBooking, language]);

  const sendQuery = async (rawText: string, speakResponse = true) => {
    const text = rawText.trim();
    if (!text || isProcessing) return;

    setVoiceError(null);
    setInput('');
    setLiveTranscript('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsProcessing(true);

    try {
      const history = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
      const reply = await api.sendAssistantMessage({
        message: text,
        language,
        history,
        pendingApprovalItem: pendingApprovalContext || undefined,
      });
      setActiveStage(reply.stage);

      const nextPending = extractPendingContextFromReply(reply);
      if (reply.preview?.type === 'booking_verified') {
        setPendingApprovalContext(null);
      } else if (nextPending) {
        setPendingApprovalContext(nextPending);
      }

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: reply.replyText,
        reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
      onDataMutated();

      if (speakResponse && reply.spokenText) {
        speakText(reply.spokenText, reply.languageUsed, {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Connection failed. Please retry.';
      setVoiceError(errMsg);
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (queuedCommand) {
      void sendQuery(queuedCommand, true);
      onClearQueuedCommand();
    }
  }, [queuedCommand]);

  const toggleMicrophone = () => {
    setVoiceError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(
        'Live browser microphone speech recognition is unavailable in this browser. Use the accessible text input fallback below.'
      );
      return;
    }

    stopSpeaking();
    setIsSpeaking(false);

    try {
      const rec = new Ctor();
      rec.lang = mapLanguageToBcp47(language);
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      let finalTranscript = '';

      rec.onstart = () => {
        setIsListening(true);
        setLiveTranscript('');
      };

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += piece + ' ';
          } else {
            interim += piece;
          }
        }
        setLiveTranscript((finalTranscript + interim).trim());
      };

      rec.onerror = (e) => {
        setIsListening(false);
        setVoiceError(mapSpeechError(e.error));
      };

      rec.onend = () => {
        setIsListening(false);
        const spoken = finalTranscript.trim();
        if (spoken) {
          void sendQuery(spoken, true);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceError('Could not initialize microphone. Please use the text input below.');
    }
  };

  const handleStopSpeaking = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const runAutonomousMcpWorkflow = async () => {
    setMcpDemoLog('Initializing external MCP agent via POST /mcp ...');
    try {
      const discover = await api.executeMcpTool(
        'compare_options',
        { category: 'transport', origin: 'Chennai', destination: 'Bangalore', budgetInr: 5000 },
        'mcp_http'
      );
      const stays = await api.executeMcpTool(
        'search_stays',
        { destination: 'Ooty', familyFriendly: true },
        'mcp_http'
      );
      const budget = await api.executeMcpTool('get_budget', {}, 'mcp_http');
      setMcpDemoLog(
        `External MCP Agent executed 3 live tools via shared backend:\n1. compare_options (${discover.executionTimeMs}ms)\n2. search_stays (${stays.executionTimeMs}ms)\n3. get_budget (${budget.executionTimeMs}ms) — Remaining budget: ₹${(
          (budget.result as BudgetSummary).remainingBudgetInr || 0
        ).toLocaleString('en-IN')}`
      );
      onDataMutated();
    } catch (err) {
      setMcpDemoLog(err instanceof Error ? err.message : 'MCP demo execution failed');
    }
  };

  const latestReply = [...messages].reverse().find((m) => m.reply)?.reply;
  const followUps = latestReply?.suggestedFollowUps || [
    'Plan a five-day trip to Goa under ₹15,000.',
    'Find the cheapest train from Chennai to Bangalore.',
    'Find a family-friendly hotel in Ooty.',
    'How much budget is remaining?',
  ];

  const triggerApprovalFromItem = async (
    itemType: 'transport' | 'hotel',
    itemId: string,
    opts?: {
      nights?: number;
      travellersCount?: number;
      checkInOrDeparture?: string;
      checkOutOrArrival?: string;
    }
  ) => {
    setVoiceError(null);
    const nights = opts?.nights || 2;
    const travellersCount = opts?.travellersCount || 2;
    setPendingApprovalContext({
      action: 'create',
      itemType,
      itemId,
      nights,
      travellersCount,
    });
    setActiveStage('Approve');
    try {
      const check = await api.createBooking({
        itemType,
        itemId,
        nights,
        travellersCount,
        checkInOrDeparture: opts?.checkInOrDeparture,
        checkOutOrArrival: opts?.checkOutOrArrival,
        consentAccepted: false,
      });
      onRequestBookingApproval({
        itemType,
        itemId,
        providerName: check.approvalSummary.providerName,
        itemTitle: check.approvalSummary.itemTitle,
        amountInr: check.approvalSummary.amountInr,
        dates: check.approvalSummary.dates,
        cancellationPolicy: check.approvalSummary.cancellationPolicy,
        remainingBudgetAfterInr: check.approvalSummary.remainingBudgetAfterInr,
        requiresBudgetOverride: check.requiresBudgetOverride,
        nights,
        travellersCount,
        checkInOrDeparture: opts?.checkInOrDeparture,
        checkOutOrArrival: opts?.checkOutOrArrival,
        idempotencyKey: `voice-${itemId}-${Date.now()}`,
      });
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Could not prepare booking approval.');
    }
  };

  const handleInlineModifyApprove = async (
    msgId: string,
    booking: BookingRecord,
    newCheckIn: string,
    newCheckOut: string
  ) => {
    if (busyApprovalMsgId) return;
    setBusyApprovalMsgId(msgId);
    setVoiceError(null);
    try {
      const updated = await onQuickModifyBooking(booking, newCheckIn, newCheckOut);
      if (updated) {
        setResolvedApprovals((prev) => ({
          ...prev,
          [msgId]: `Approved & Rescheduled to ${updated.checkInOrDeparture} – ${updated.checkOutOrArrival}`,
        }));
        setPendingApprovalContext(null);
        setActiveStage('Verify');
        setMessages((prev) => [
          ...prev,
          {
            id: `mod-ok-${Date.now()}`,
            role: 'assistant',
            text: `Verified! Booking ${updated.bookingRef} (${updated.providerName}) has been rescheduled to ${updated.checkInOrDeparture} – ${updated.checkOutOrArrival}.`,
            reply: {
              replyText: '',
              spokenText: '',
              languageUsed: language,
              intent: 'modify_booking',
              stage: 'Verify',
              clarificationNeeded: false,
              missingFields: [],
              extractedEntities: {},
              suggestedFollowUps: ['Show my upcoming bookings.', 'How much budget is remaining?'],
              preview: { type: 'booking_verified', payload: updated },
              engine: 'rule_based_fallback',
            },
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Failed to apply modification.');
    } finally {
      setBusyApprovalMsgId(null);
    }
  };

  const handleInlineCancelApprove = async (msgId: string, booking: BookingRecord) => {
    if (busyApprovalMsgId) return;
    setBusyApprovalMsgId(msgId);
    setVoiceError(null);
    try {
      const updated = await onQuickCancelBooking(booking);
      if (updated) {
        setResolvedApprovals((prev) => ({
          ...prev,
          [msgId]: `Approved & Refunded ₹${updated.refundAmountInr.toLocaleString('en-IN')}`,
        }));
        setPendingApprovalContext(null);
        setActiveStage('Verify');
        setMessages((prev) => [
          ...prev,
          {
            id: `can-ok-${Date.now()}`,
            role: 'assistant',
            text: `Verified! Booking ${updated.bookingRef} (${updated.providerName}) is ${updated.status} with simulated refund of ₹${updated.refundAmountInr.toLocaleString('en-IN')}.`,
            reply: {
              replyText: '',
              spokenText: '',
              languageUsed: language,
              intent: 'cancel_booking',
              stage: 'Verify',
              clarificationNeeded: false,
              missingFields: [],
              extractedEntities: {},
              suggestedFollowUps: ['Show my upcoming bookings.', 'Plan a weekend trip to Ooty.'],
              preview: { type: 'booking_verified', payload: updated },
              engine: 'rule_based_fallback',
            },
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Failed to process cancellation.');
    } finally {
      setBusyApprovalMsgId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & No-Screens Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            VOYAGE AI Assistant
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Multilingual conversational AI chatbot, voice-first planning, explicit approval, and No Screens Experience.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Assistant language"
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          >
            <option value="en-IN">English (Indian Accent)</option>
            <option value="hi-IN">हिन्दी (Hindi)</option>
            <option value="ta-IN">தமிழ் (Tamil)</option>
            <option value="hinglish">Hinglish (Mixed)</option>
            <option value="tanglish">Tanglish (Mixed)</option>
          </select>

          <button
            type="button"
            onClick={() => onToggleNoScreens(!noScreensMode)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              noScreensMode
                ? 'bg-violet-600 text-white border-violet-600'
                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {noScreensMode ? 'Exit No Screens Mode' : 'Activate No Screens Experience'}
          </button>
        </div>
      </div>

      {/* No Screens 8-Stage Progress Rail */}
      {noScreensMode && (
        <div className="rounded-2xl border border-violet-200 dark:border-violet-900/60 bg-gradient-to-br from-violet-50/70 via-white to-sky-50/70 dark:from-[#16122E] dark:via-[#0B1727] dark:to-[#092136] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                No Screens Experience — Voice-Only Lifecycle
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Complete discovery, comparison, planning, consent, and verified booking without touching dashboards.
              </p>
            </div>
            <button
              type="button"
              onClick={runAutonomousMcpWorkflow}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Run External MCP Client Demo</span>
            </button>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {NO_SCREENS_STAGES.map((stage, idx) => {
              const currentIdx = NO_SCREENS_STAGES.indexOf(activeStage);
              const done = idx <= currentIdx;
              return (
                <div
                  key={stage}
                  className={`px-2 py-2 rounded-lg text-center border text-xs font-semibold ${
                    stage === activeStage
                      ? 'border-violet-600 bg-violet-600 text-white'
                      : done
                      ? 'border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 text-slate-500'
                  }`}
                >
                  {idx + 1}. {stage}
                </div>
              );
            })}
          </div>

          {mcpDemoLog && (
            <pre className="p-3.5 rounded-xl bg-slate-950 text-teal-300 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
              {mcpDemoLog}
            </pre>
          )}
        </div>
      )}

      {/* Main Assistant Split Layout */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left Voice Controls Console */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col items-center text-center space-y-5">
            <button
              type="button"
              onClick={toggleMicrophone}
              aria-label={isListening ? 'Stop listening' : 'Tap to speak'}
              className={`w-24 h-24 rounded-full flex items-center justify-center text-white shadow-xl transition-transform cursor-pointer ${
                isListening
                  ? 'bg-violet-600 scale-105 shadow-violet-500/30'
                  : 'bg-gradient-to-br from-sky-600 via-teal-500 to-violet-600 hover:scale-105 shadow-sky-500/25'
              }`}
            >
              {isListening ? <MicOff className="w-9 h-9" /> : <Mic className="w-9 h-9" />}
            </button>

            <div className="w-full space-y-2">
              <VoiceWaveform
                active={isListening || isSpeaking || isProcessing}
                mode={isListening ? 'listening' : isSpeaking ? 'speaking' : 'idle'}
              />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {isListening
                  ? 'Listening to your voice...'
                  : isSpeaking
                  ? 'Speaking response aloud...'
                  : isProcessing
                  ? 'Consulting travel tools...'
                  : 'Tap microphone and speak naturally'}
              </p>
              {liveTranscript && (
                <p className="text-xs italic text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 p-2 rounded-lg">
                  &ldquo;{liveTranscript}&rdquo;
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-2 w-full">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={handleStopSpeaking}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop Speaking</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  speakText(
                    latestReply?.spokenText ||
                      'Tap the microphone and tell me where in India you want to travel.',
                    language,
                    { onStart: () => setIsSpeaking(true), onEnd: () => setIsSpeaking(false) }
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Replay Last Voice</span>
              </button>
            </div>

            {!speechSupported && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-lg border border-amber-200 dark:border-amber-900">
                SpeechRecognition is unavailable in this browser; accessible text input is active on the right.
              </p>
            )}

            {voiceError && (
              <div className="w-full text-left flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{voiceError}</span>
              </div>
            )}

            <div className="w-full pt-3 border-t border-slate-100 dark:border-slate-800 text-left space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Suggested Follow-Up Commands
              </p>
              <div className="flex flex-col gap-1.5">
                {followUps.map((f) => (
                  <button
                    key={f}
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void sendQuery(f, true)}
                    className="text-left text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-sky-400 text-slate-700 dark:text-slate-200 bg-slate-50/70 dark:bg-slate-800/50 disabled:opacity-50 cursor-pointer"
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Conversation Stream & Actionable Previews */}
        <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden min-h-[520px]">
          <div className="flex-1 p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[600px]">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 text-[11px] opacity-75 mb-1">
                    {m.role === 'assistant' ? <Bot className="w-3.5 h-3.5" /> : null}
                    <span>{m.role === 'user' ? 'You' : 'VOYAGE AI'}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{m.timestamp}</span>
                    {m.reply && (
                      <>
                        <span>·</span>
                        <span>{m.reply.engine === 'gemini' ? 'Gemini AI' : 'Smart Travel Engine'}</span>
                      </>
                    )}
                  </div>
                  <p>{m.text}</p>
                </div>

                {/* Inline Interactive Preview Cards */}
                {m.reply?.preview?.type === 'comparison' && (
                  <div className="w-full mt-2 grid sm:grid-cols-2 gap-3">
                    {((m.reply.preview.payload as { category: string; items: Array<TransportOption | HotelOption> })
                      .items || []
                    )
                      .slice(0, 4)
                      .map((item) => {
                        const isTransport = 'provider' in item;
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                {isTransport ? item.provider : item.name}
                              </p>
                              <span className="font-mono tabular-nums text-xs font-bold text-sky-700 dark:text-sky-300 shrink-0">
                                ₹{(isTransport ? item.priceInr : item.pricePerNightInr).toLocaleString('en-IN')}
                              </span>
                            </div>
                            {item.badges && item.badges.length > 0 && (
                              <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                                {item.badges.join(' · ')}
                              </p>
                            )}
                            {item.reason && (
                              <p className="text-xs text-slate-600 dark:text-slate-300">{item.reason}</p>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void triggerApprovalFromItem(isTransport ? 'transport' : 'hotel', item.id)
                              }
                              className="w-full py-1.5 px-3 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
                            >
                              Request Booking Approval
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}

                {m.reply?.preview?.type === 'itinerary' && (
                  <div className="w-full mt-2 p-4 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 space-y-3">
                    {(() => {
                      const itin = m.reply.preview.payload as ItineraryRecord;
                      const cb = itin.costBreakdown;
                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {itin.origin} → {itin.destination} ({itin.daysCount} Days · {itin.travellersCount} pax)
                            </p>
                            <span className="font-mono tabular-nums text-xs font-bold text-teal-700 dark:text-teal-300">
                              Least Total ₹{itin.totalEstimatedCostInr.toLocaleString('en-IN')} / ₹
                              {itin.budgetInr.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {itin.transportSummary} · {itin.hotelSummary}
                          </p>
                          {cb && (
                            <div className="grid sm:grid-cols-3 gap-2 text-xs">
                              {cb.cheapestTrain && (
                                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 space-y-1.5">
                                  <div>
                                    <p className="font-bold text-teal-700 dark:text-teal-300">
                                      Train {cb.leastCostTransportMode === 'train' ? '· Least Cost' : ''}
                                    </p>
                                    <p className="font-mono tabular-nums font-extrabold text-slate-900 dark:text-white">
                                      ₹{cb.cheapestTrain.totalForGroupRoundTripInr.toLocaleString('en-IN')} round-trip
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      ₹{cb.cheapestTrain.oneWayPerPersonInr.toLocaleString('en-IN')}/pax · {cb.cheapestTrain.provider}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void triggerApprovalFromItem('transport', cb.cheapestTrain!.id, {
                                        nights: Math.max(1, itin.daysCount - 1),
                                        travellersCount: itin.travellersCount,
                                        checkInOrDeparture: itin.startDate,
                                        checkOutOrArrival: itin.endDate,
                                      })
                                    }
                                    className="w-full py-1 px-2 text-[11px] font-semibold rounded-md bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                                  >
                                    Request Approval &amp; Book Train
                                  </button>
                                </div>
                              )}
                              {cb.cheapestFlight && (
                                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                                  <div>
                                    <p className="font-bold text-sky-700 dark:text-sky-300">Aeroplane (Flight)</p>
                                    <p className="font-mono tabular-nums font-extrabold text-slate-900 dark:text-white">
                                      ₹{cb.cheapestFlight.totalForGroupRoundTripInr.toLocaleString('en-IN')} round-trip
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      ₹{cb.cheapestFlight.oneWayPerPersonInr.toLocaleString('en-IN')}/pax · {cb.cheapestFlight.provider}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void triggerApprovalFromItem('transport', cb.cheapestFlight!.id, {
                                        nights: Math.max(1, itin.daysCount - 1),
                                        travellersCount: itin.travellersCount,
                                        checkInOrDeparture: itin.startDate,
                                        checkOutOrArrival: itin.endDate,
                                      })
                                    }
                                    className="w-full py-1 px-2 text-[11px] font-semibold rounded-md bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
                                  >
                                    Request Approval &amp; Book Flight
                                  </button>
                                </div>
                              )}
                              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                <p className="font-bold text-slate-900 dark:text-white">Stay + Meals + Savings</p>
                                <p className="font-mono tabular-nums font-extrabold text-slate-900 dark:text-white">
                                  ₹{(cb.stayCostInr + cb.foodAndActivitiesCostInr).toLocaleString('en-IN')}
                                </p>
                                <p className="text-[11px] text-teal-700 dark:text-teal-300 font-semibold">
                                  {cb.savingsWithLeastCostInr > 0
                                    ? `Save ₹${cb.savingsWithLeastCostInr.toLocaleString('en-IN')} vs flying`
                                    : 'Least-cost plan active'}
                                </p>
                              </div>
                            </div>
                          )}
                          <div className="grid sm:grid-cols-2 gap-2 pt-1">
                            {itin.days.slice(0, 4).map((d) => (
                              <div
                                key={d.dayNumber}
                                className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                              >
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  Day {d.dayNumber}: {d.title}
                                </p>
                                <p className="text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                                  {d.morning}
                                </p>
                              </div>
                            ))}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                {m.reply?.preview?.type === 'booking_approval' && (
                  <div className="w-full mt-2 p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20 space-y-2">
                    {(() => {
                      const payload = m.reply.preview.payload as {
                        action: 'modify' | 'cancel';
                        booking: BookingRecord;
                        suggestedNewCheckIn?: string;
                        suggestedNewCheckOut?: string;
                      };
                      const resolvedText = resolvedApprovals[m.id];
                      const isBusyThis = busyApprovalMsgId === m.id;

                      return (
                        <>
                          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                            <ShieldCheck className="w-4 h-4" />
                            <span>
                              Approval Required: {payload.action === 'modify' ? 'Reschedule' : 'Cancel'}{' '}
                              {payload.booking.bookingRef}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300">
                            {payload.booking.providerName} · {payload.booking.cancellationPolicy}
                          </p>
                          {resolvedText ? (
                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{resolvedText}</span>
                            </div>
                          ) : payload.action === 'modify' ? (
                            <button
                              type="button"
                              disabled={Boolean(busyApprovalMsgId)}
                              onClick={() =>
                                void handleInlineModifyApprove(
                                  m.id,
                                  payload.booking,
                                  payload.suggestedNewCheckIn || '2026-12-20',
                                  payload.suggestedNewCheckOut || '2026-12-22'
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {isBusyThis
                                  ? 'Applying Reschedule...'
                                  : `Approve Reschedule to ${payload.suggestedNewCheckIn} – ${payload.suggestedNewCheckOut}`}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={Boolean(busyApprovalMsgId)}
                              onClick={() => void handleInlineCancelApprove(m.id, payload.booking)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                              <span>
                                {isBusyThis ? 'Processing Refund...' : 'Approve Cancellation & Refund'}
                              </span>
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {m.reply?.preview?.type === 'booking_verified' && (
                  <div className="w-full mt-2 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/20 space-y-1.5 text-xs">
                    {(() => {
                      const b = m.reply.preview.payload as BookingRecord;
                      return (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Verified Booking · {b.bookingRef} ({b.status})</span>
                            </span>
                            <span className="font-mono tabular-nums font-extrabold text-slate-900 dark:text-white">
                              ₹{b.amountInr.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300">
                            {b.providerName} · {b.itemTitle} · {b.checkInOrDeparture} to {b.checkOutOrArrival}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            TXN: {b.transactionId} {b.refundAmountInr > 0 ? `· Refunded ₹${b.refundAmountInr.toLocaleString('en-IN')}` : ''}
                          </p>
                        </>
                      );
                    })()}
                  </div>
                )}

                {m.reply?.preview?.type === 'bookings_list' && (
                  <div className="w-full mt-2 space-y-2">
                    {(m.reply.preview.payload as BookingRecord[]).slice(0, 3).map((b) => (
                      <div
                        key={b.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {b.bookingRef} · {b.providerName}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400">
                            {b.destination} · {b.checkInOrDeparture} to {b.checkOutOrArrival}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-300">
                            ₹{b.amountInr.toLocaleString('en-IN')}
                          </p>
                          <p className="font-semibold text-teal-700 dark:text-teal-300">{b.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>

          {/* Accessible Text Input Fallback Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuery(input, true);
            }}
            className="border-t border-slate-200 dark:border-slate-800 p-3 sm:p-4 bg-slate-50 dark:bg-slate-950/60 flex items-center gap-2"
          >
            <label htmlFor="assistant-text-input" className="sr-only">
              Type a travel command
            </label>
            <input
              id="assistant-text-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask VOYAGE AI or type: 'Plan a 5-day Goa trip under ₹15,000', 'Approve', or 'Hello'"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || isProcessing}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              <Sparkles className="w-4 h-4 hidden sm:inline" />
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
