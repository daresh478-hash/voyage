import { useState } from 'react';
import {
  Bell,
  Compass,
  Globe2,
  LogIn,
  Menu,
  Mic,
  Moon,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { LanguageCode, NotificationItem, UserProfile } from '../types/travel';

export type AppSection =
  | 'home'
  | 'assistant'
  | 'explore'
  | 'trips'
  | 'bookings'
  | 'budget'
  | 'group'
  | 'mcp';

interface NavbarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection, openNoScreens?: boolean) => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  isDark: boolean;
  onToggleDark: () => void;
  user: UserProfile | null;
  onOpenAuth: () => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
}

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  'en-IN': 'English (India)',
  'hi-IN': 'हिन्दी (Hindi)',
  'ta-IN': 'தமிழ் (Tamil)',
  hinglish: 'Hinglish',
  tanglish: 'Tanglish',
};

export function Navbar({
  activeSection,
  onNavigate,
  language,
  onChangeLanguage,
  isDark,
  onToggleDark,
  user,
  onOpenAuth,
  notifications,
  onMarkNotificationRead,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const isTripsArea = ['trips', 'bookings', 'budget', 'group'].includes(activeSection);

  return (
    <>
      {/* Top Bar Contract: Zone 1 (Wordmark) — Zone 2 (5 concise links) — Zone 3 (Primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#07111E]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 rounded-md"
          >
            <Compass className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>VOYAGEAI</span>
          </button>

          {/* Zone 2: 5 concise single-line links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {[
              { id: 'home' as const, label: 'Home', active: activeSection === 'home' },
              { id: 'assistant' as const, label: 'AI Assistant', active: activeSection === 'assistant' },
              { id: 'explore' as const, label: 'Explore', active: activeSection === 'explore' },
              { id: 'trips' as const, label: 'My Trips', active: isTripsArea },
              { id: 'mcp' as const, label: 'MCP Integration', active: activeSection === 'mcp' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  item.active
                    ? 'border-sky-600 text-sky-700 dark:border-sky-400 dark:text-sky-300 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary CTA + Mobile drawer toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('assistant', true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 rounded-lg shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>No Screens Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Contextual Workspace & Utility Sub-Bar (Scrolls cleanly, keeps mobile sticky height minimal) */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0B1727]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
          {/* Direct sub-navigation for all workspace screens */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'trips', label: 'My Trips' },
                { id: 'bookings', label: 'My Bookings' },
                { id: 'budget', label: 'Budget' },
                { id: 'group', label: 'Group Travel' },
                { id: 'mcp', label: 'MCP Hub' },
              ] as Array<{ id: AppSection; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  activeSection === tab.id
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Language, Notifications, Theme Toggle, Profile / Login */}
          <div className="flex items-center gap-2 ml-auto">
            <label className="sr-only" htmlFor="global-lang-select">
              Select Conversation Language
            </label>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <Globe2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
              <select
                id="global-lang-select"
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                className="bg-transparent text-slate-700 dark:text-slate-200 font-medium focus:outline-none cursor-pointer"
              >
                {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                  <option key={code} value={code} className="bg-white dark:bg-slate-900">
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                aria-label="Travel notifications"
              >
                <Bell className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                    ({unreadCount})
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50 p-3">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Smart Travel Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => onMarkNotificationRead(n.id)}
                          className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                            n.isRead
                              ? 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 opacity-75'
                              : 'border-sky-200 dark:border-sky-900/60 bg-sky-50/60 dark:bg-sky-950/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {n.isSimulated ? 'Simulated Demo' : 'Verified'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={onToggleDark}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {/* User Profile / Login / Sign Up */}
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {user && !user.isDemo ? (
                <>
                  <User className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span className="max-w-[110px] truncate">{user.name}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>Guest Demo · Sign In</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1727] px-4 py-3 grid grid-cols-2 gap-2">
          {(
            [
              { id: 'home', label: 'Home' },
              { id: 'assistant', label: 'AI Assistant' },
              { id: 'explore', label: 'Explore' },
              { id: 'trips', label: 'My Trips' },
              { id: 'bookings', label: 'My Bookings' },
              { id: 'budget', label: 'Budget' },
              { id: 'group', label: 'Group Travel' },
              { id: 'mcp', label: 'MCP Integration' },
            ] as Array<{ id: AppSection; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileMenuOpen(false);
              }}
              className={`px-3 py-2 text-left text-sm font-medium rounded-lg border ${
                activeSection === item.id
                  ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
