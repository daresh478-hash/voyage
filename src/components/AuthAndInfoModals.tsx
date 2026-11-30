import { useState } from 'react';
import { Lock, UserPlus, X } from 'lucide-react';
import type { LanguageCode, UserProfile } from '../types/travel';
import { api, setAuthToken } from '../lib/api';

interface AuthModalProps {
  open: boolean;
  user: UserProfile | null;
  onClose: () => void;
  onAuthSuccess: (user: UserProfile) => void;
}

export function AuthModal({ open, user, onClose, onAuthSuccess }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [lang, setLang] = useState<LanguageCode>('en-IN');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        tab === 'login'
          ? await api.login(email, password)
          : await api.register({ name, email, phone, password, preferredLanguage: lang });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestDemo = async () => {
    setLoading(true);
    try {
      const res = await api.useGuestDemo();
      setAuthToken(res.token);
      onAuthSuccess(res.user);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {user && !user.isDemo ? 'Account Profile' : 'VOYAGEAI Account & Guest Demo'}
            </h2>
            <p className="text-xs text-slate-500">
              {user ? `Signed in as ${user.name} (${user.email})` : 'Instant guest access available'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close account modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'login' ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs' : 'text-slate-600'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'register' ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {tab === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Preferred Voice Language
              </label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as LanguageCode)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">Hindi</option>
                <option value="ta-IN">Tamil</option>
                <option value="hinglish">Hinglish</option>
                <option value="tanglish">Tanglish</option>
              </select>
            </div>
          )}

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
          >
            {tab === 'login' ? <Lock className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>{loading ? 'Please wait...' : tab === 'login' ? 'Sign In' : 'Create Account'}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => void handleGuestDemo()}
            className="w-full py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Continue with Guest Demo Account (No Registration Required)
          </button>
        </div>
      </div>
    </div>
  );
}

const INFO_CONTENT: Record<string, { title: string; body: string[] }> = {
  about: {
    title: 'About VOYAGEAI',
    body: [
      'VOYAGEAI transforms fragmented travel planning into one intelligent conversation tailored for Indian travellers.',
      'Our Vision: To make every journey accessible through the simplicity of human conversation—supporting senior citizens, families, groups, and first-time travellers.',
    ],
  },
  features: {
    title: 'Platform Capabilities',
    body: [
      '• Multilingual Voice Assistant (English, Hindi, Tamil, Hinglish, Tanglish) with accessible text fallback.',
      '• Unified Search & AI Comparison across flights, trains, buses, stays, and activities with reasoned badges.',
      '• Explicit Consent & Idempotency-Protected Booking Management, Real-Time ₹ Budget Dashboard, and Group Splitting.',
    ],
  },
  how: {
    title: 'How No Screens Travel Works',
    body: [
      'Understand → Discover → Compare → Plan → Approve → Book → Verify → Manage.',
      'Speak naturally to VOYAGEAI, review spoken & visual provider/cancellation terms, grant explicit approval, and track verified receipts and budgets.',
    ],
  },
  mcp: {
    title: 'MCP Server & Open Source Architecture',
    body: [
      'VOYAGEAI exposes 10 live travel tools over the Streamable HTTP Model Context Protocol endpoint at /mcp.',
      'Both the React interface and external AI agents execute identical SQLite-backed booking, budget, and itinerary logic.',
    ],
  },
  privacy: {
    title: 'Privacy Policy (Demo Mode)',
    body: [
      'In Hackathon Demo Mode, VOYAGEAI uses synthetic traveller profiles and simulated bookings without collecting real payments or sensitive financial credentials.',
      'Session authentication tokens stay strictly in memory, and user consent records are logged for auditability.',
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    body: [
      'All travel prices, schedules, and booking confirmations displayed in Demo Mode are simulated sample inventory for demonstration purposes.',
      'No financial transaction is ever initiated without explicit user confirmation.',
    ],
  },
  help: {
    title: 'Help Centre & Accessibility',
    body: [
      'If microphone permission is unavailable or background noise interferes, use the accessible text input bar inside VOYAGE AI Assistant.',
      'Tap "Read Aloud" or "Stop Speaking" at any time to control voice playback.',
    ],
  },
  contact: {
    title: 'Contact VOYAGEAI',
    body: [
      'Project Team: VOYAGEAI — One Conversation. Every Destination.',
      'Use the MCP Integration console to inspect live APIs or reach out via your hackathon showcase channel.',
    ],
  },
};

export function InfoModal({ topic, onClose }: { topic: string | null; onClose: () => void }) {
  if (!topic || !INFO_CONTENT[topic]) return null;
  const info = INFO_CONTENT[topic];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{info.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {info.body.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
