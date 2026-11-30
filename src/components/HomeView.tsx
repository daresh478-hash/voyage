import { ArrowRight, Globe2, MapPin, Mic, Play, Sparkles, Volume2 } from 'lucide-react';
import type { DestinationInfo, LanguageCode } from '../types/travel';
import { TravelGlobe3D } from './TravelGlobe3D';
import { VoiceWaveform } from './VoiceWaveform';
import type { AppSection } from './Navbar';

interface HomeViewProps {
  destinations: DestinationInfo[];
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onRunVoiceCommand: (command: string, noScreens?: boolean) => void;
  onNavigate: (section: AppSection, openNoScreens?: boolean) => void;
  onSelectDestination: (name: string) => void;
  onOpenInfo: (topic: 'about' | 'features' | 'how' | 'mcp' | 'privacy' | 'terms' | 'help' | 'contact') => void;
  isDark: boolean;
}

const EXAMPLE_COMMANDS = [
  'Plan a five-day trip to Goa under ₹15,000.',
  'Find the cheapest train from Chennai to Bangalore.',
  'Find a family-friendly hotel in Ooty.',
  'Show my upcoming bookings.',
  'How much budget is remaining?',
  'Reschedule my hotel booking.',
  'Plan a weekend trip with four friends.',
];

const PILOT_TARGETS = [
  { metric: '1,000+', label: 'Proposed pilot users (Year 1 target)' },
  { metric: '80%', label: 'Target supported voice-task completion' },
  { metric: '40%', label: 'Target reduction in trip-planning time' },
  { metric: '85%', label: 'Target pilot user satisfaction' },
  { metric: '3+', label: 'Supported Indian languages & mixed speech' },
  { metric: '100%', label: 'Backend booking verification target' },
];

export function HomeView({
  destinations,
  language,
  onChangeLanguage,
  onRunVoiceCommand,
  onNavigate,
  onSelectDestination,
  onOpenInfo,
  isDark,
}: HomeViewProps) {
  return (
    <div className="space-y-16 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-gradient-to-b from-sky-50/70 via-white to-slate-50 dark:from-[#0A192D] dark:via-[#07111E] dark:to-[#07111E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 grid lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Core Proposition + Voice Centrepiece */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wide text-sky-700 dark:text-sky-300">
                No Screens · Multilingual Voice & MCP Travel Platform
              </p>
              <h1
                className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12] max-w-2xl"
                style={{ textWrap: 'balance' }}
              >
                Your Entire Journey, One Conversation Away.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Search, compare, plan and manage your complete journey with India&apos;s multilingual AI travel
                assistant. Just speak, and VOYAGEAI handles the complexity.
              </p>
            </div>

            {/* Central Interactive Voice Hub Card */}
            <div className="glass-surface rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Don&apos;t search. Don&apos;t scroll. Just speak.
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Supports English, Hindi, Tamil, Hinglish, Tanglish & Indian regional accents
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <Globe2 className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <select
                    aria-label="Hero voice language selector"
                    value={language}
                    onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-medium"
                  >
                    <option value="en-IN">English (India)</option>
                    <option value="hi-IN">हिन्दी (Hindi)</option>
                    <option value="ta-IN">தமிழ் (Tamil)</option>
                    <option value="hinglish">Hinglish</option>
                    <option value="tanglish">Tanglish</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 py-2">
                <button
                  type="button"
                  onClick={() => onNavigate('assistant', true)}
                  className="relative w-16 h-16 rounded-full bg-gradient-to-br from-sky-600 via-teal-500 to-violet-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/25 hover:scale-105 transition-transform shrink-0 cursor-pointer"
                  aria-label="Start Voice Conversation"
                >
                  <Mic className="w-7 h-7" />
                </button>
                <div className="flex-1 w-full">
                  <VoiceWaveform active mode="speaking" />
                  <p className="text-center sm:text-left text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tap the microphone to launch hands-free No Screens Mode or pick a prompt below
                  </p>
                </div>
              </div>

              {/* 4 Primary Action Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('assistant', true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Start Voice</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRunVoiceCommand('Plan a five-day trip to Goa under ₹15,000.')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                  <span>Plan My Trip</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('explore')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Explore</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('mcp')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Try Live Demo</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive 3D Globe */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <TravelGlobe3D
              destinations={destinations}
              onSelectDestination={onSelectDestination}
              isDark={isDark}
            />
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  MCP-Powered Autonomous Travel Backend
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  10 live travel tools shared across voice assistant &amp; external AI agents at{' '}
                  <code className="font-mono text-sky-700 dark:text-sky-300">/mcp</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('mcp')}
                className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline whitespace-nowrap shrink-0"
              >
                Inspect MCP →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Clickable Example Voice Commands */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Try Saying or Clicking a Command
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Every prompt runs directly through the VOYAGEAI conversational engine and live SQLite travel database.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 dark:text-sky-300 hover:underline"
          >
            <span>Open Full Voice Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {EXAMPLE_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => onRunVoiceCommand(cmd)}
              className="group text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-sky-400 dark:hover:border-sky-600 transition-all flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-sky-300">
                  &ldquo;{cmd}&rdquo;
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Speak or execute via VOYAGE AI Assistant
                </p>
              </div>
              <Volume2 className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0 mt-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* Curated Indian Destinations Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Explore Curated Indian Destinations
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Click any hub to discover sample trains, flights, family-friendly hotels, and day-wise itineraries.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Hackathon Demo Dataset · Prices in INR (₹)
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {destinations.slice(0, 6).map((dest) => (
            <article
              key={dest.name}
              onClick={() => onSelectDestination(dest.name)}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden cursor-pointer hover:border-sky-400 dark:hover:border-sky-600 transition-all"
            >
              <div className={`relative h-48 overflow-hidden bg-gradient-to-br ${dest.accentGradient}`}>
                {dest.imageUrl ? (
                  <img
                    src={dest.imageUrl}
                    alt={`${dest.name}, ${dest.state}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <p className="text-xs text-sky-200">
                    {dest.state} · Best {dest.bestSeason}
                  </p>
                  <h3 className="text-xl font-bold">{dest.name}</h3>
                </div>
              </div>
              <div className="p-4 space-y-2">
                <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{dest.tagline}</p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <span>Ideal {dest.idealDays} days</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                    ~₹{dest.avgDailyCostInr.toLocaleString('en-IN')}/day
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Remaining 4 Indian city hubs as crisp typographic architectural cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {destinations.slice(6).map((dest) => (
            <button
              key={dest.name}
              type="button"
              onClick={() => onSelectDestination(dest.name)}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-500 transition-colors space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{dest.name}</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">{dest.state}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{dest.tagline}</p>
              <p className="text-xs font-mono tabular-nums text-sky-700 dark:text-sky-300 pt-1">
                From ~₹{dest.avgDailyCostInr.toLocaleString('en-IN')}/day · {dest.bestSeason}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Impact Section (Proposed Pilot Targets) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 sm:p-10 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
              Proposed First-Year Pilot Targets (Pre-Deployment Goals)
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Making Travel Smarter, Simpler and Accessible for Every Indian.
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              These figures represent VOYAGEAI&apos;s proposed first-year pilot benchmarks, not achieved historical metrics.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
            {PILOT_TARGETS.map((item) => (
              <div
                key={item.label}
                className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
              >
                <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                  {item.metric}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About VOYAGEAI & Vision */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-8 items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-sky-50 via-white to-violet-50/60 dark:from-[#0C1D33] dark:via-[#0A1628] dark:to-[#15132B] p-6 sm:p-10">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">About VOYAGEAI</h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              VOYAGEAI transforms fragmented travel planning into one intelligent conversation. By combining
              multilingual voice interaction, personalized recommendations, MCP-powered automation and secure
              booking management, it aims to make travel more accessible, convenient and affordable for Indian
              travellers.
            </p>
          </div>
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-6 space-y-2">
            <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">Our Vision</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
              To make every journey accessible through the simplicity of human conversation.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 pt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="text-base font-extrabold text-slate-900 dark:text-white">VOYAGEAI</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              VOYAGEAI — One Conversation. Every Destination.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <button type="button" onClick={() => onOpenInfo('about')} className="hover:text-sky-600">
              About VOYAGEAI
            </button>
            <button type="button" onClick={() => onOpenInfo('features')} className="hover:text-sky-600">
              Features
            </button>
            <button type="button" onClick={() => onOpenInfo('how')} className="hover:text-sky-600">
              How It Works
            </button>
            <button type="button" onClick={() => onNavigate('mcp')} className="hover:text-sky-600">
              MCP Documentation
            </button>
            <button type="button" onClick={() => onOpenInfo('privacy')} className="hover:text-sky-600">
              Privacy Policy
            </button>
            <button type="button" onClick={() => onOpenInfo('terms')} className="hover:text-sky-600">
              Terms and Conditions
            </button>
            <button type="button" onClick={() => onOpenInfo('help')} className="hover:text-sky-600">
              Help Centre
            </button>
            <button type="button" onClick={() => onOpenInfo('mcp')} className="hover:text-sky-600">
              GitHub Repository
            </button>
            <button type="button" onClick={() => onOpenInfo('contact')} className="hover:text-sky-600">
              Contact
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
