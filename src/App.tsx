import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type {
  BookingRecord,
  BudgetSummary,
  DestinationInfo,
  ItineraryRecord,
  LanguageCode,
  NotificationItem,
  TravelGroup,
  UserProfile,
} from './types/travel';
import { api } from './lib/api';
import { Navbar, type AppSection } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { VoiceAssistantView } from './components/VoiceAssistantView';
import { ExploreView } from './components/ExploreView';
import { TripsAndBookingsView } from './components/TripsAndBookingsView';
import { BudgetAndGroupView } from './components/BudgetAndGroupView';
import { McpHubView } from './components/McpHubView';
import {
  BookingApprovalModal,
  type PendingBookingPreview,
} from './components/BookingApprovalModal';
import { AuthModal, InfoModal } from './components/AuthAndInfoModals';

export default function App() {
  const [section, setSection] = useState<AppSection>('home');
  const [noScreensMode, setNoScreensMode] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>('en-IN');

  const [user, setUser] = useState<UserProfile | null>(null);
  const [destinations, setDestinations] = useState<DestinationInfo[]>([]);
  const [itineraries, setItineraries] = useState<ItineraryRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [budget, setBudget] = useState<BudgetSummary | null>(null);
  const [groups, setGroups] = useState<TravelGroup[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [selectedExploreDest, setSelectedExploreDest] = useState('Goa');
  const [queuedVoiceCommand, setQueuedVoiceCommand] = useState<string | null>(null);

  const [pendingBooking, setPendingBooking] = useState<PendingBookingPreview | null>(null);
  const [lastVerifiedBooking, setLastVerifiedBooking] = useState<BookingRecord | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [infoTopic, setInfoTopic] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const refreshWorkspaceData = async () => {
    try {
      const [meRes, destRes, itinRes, bkgRes, budRes, grpRes, notifRes] = await Promise.all([
        api.getMe(),
        api.getDestinations(),
        api.getItineraries(),
        api.getBookings(),
        api.getBudget(),
        api.getGroups(),
        api.getNotifications(),
      ]);
      if (meRes.user) {
        setUser(meRes.user);
      }
      setDestinations(destRes.destinations);
      setItineraries(itinRes.itineraries);
      setBookings(bkgRes.bookings);
      setBudget(budRes.budget);
      setGroups(grpRes.groups);
      setNotifications(notifRes.notifications);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not sync workspace data', 'error');
    }
  };

  useEffect(() => {
    void refreshWorkspaceData();
  }, []);

  const handleNavigate = (next: AppSection, openNoScreens?: boolean) => {
    setSection(next);
    if (typeof openNoScreens === 'boolean') {
      setNoScreensMode(openNoScreens);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeLanguage = async (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    try {
      await api.updateLanguage(nextLang);
    } catch {
      // Ignore transient preference save errors
    }
  };

  const handleRunVoiceCommand = (command: string, activateNoScreens = false) => {
    setQueuedVoiceCommand(command);
    setNoScreensMode(activateNoScreens);
    setSection('assistant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDestination = (name: string) => {
    setSelectedExploreDest(name);
    setSection('explore');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGenerateItineraryFromExplore = async (origin: string, destination: string) => {
    try {
      await api.createItinerary({ origin, destination, daysCount: 4, travellersCount: 2, budgetInr: 15000 });
      await refreshWorkspaceData();
      setSection('trips');
      showToast(`Generated 4-day ${destination} itinerary.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Itinerary creation failed', 'error');
    }
  };

  const handleApprovePendingBooking = async (overspendApproved: boolean) => {
    if (!pendingBooking) return;
    setBookingBusy(true);
    try {
      const res = await api.createBooking({
        itemType: pendingBooking.itemType,
        itemId: pendingBooking.itemId,
        checkInOrDeparture: pendingBooking.checkInOrDeparture,
        checkOutOrArrival: pendingBooking.checkOutOrArrival,
        nights: pendingBooking.nights,
        travellersCount: pendingBooking.travellersCount,
        consentAccepted: true,
        overspendApproved,
        idempotencyKey: pendingBooking.idempotencyKey,
        channel: noScreensMode ? 'no_screens_voice' : 'web_ui',
      });
      if (res.requiresApproval && res.requiresBudgetOverride) {
        setPendingBooking({
          ...pendingBooking,
          requiresBudgetOverride: true,
          remainingBudgetAfterInr: res.approvalSummary.remainingBudgetAfterInr,
        });
        showToast(res.message, 'error');
        return;
      }
      if (res.booking) {
        setLastVerifiedBooking(res.booking);
      }
      setPendingBooking(null);
      await refreshWorkspaceData();
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Booking verification failed', 'error');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleQuickModify = async (
    b: BookingRecord,
    newCheckIn: string,
    newCheckOut: string
  ): Promise<BookingRecord | null> => {
    try {
      const res = await api.modifyBooking(b.bookingRef, {
        newCheckIn,
        newCheckOut,
        consentAccepted: true,
      });
      await refreshWorkspaceData();
      showToast(res.message);
      return res.booking || null;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reschedule failed', 'error');
      return null;
    }
  };

  const handleQuickCancel = async (b: BookingRecord): Promise<BookingRecord | null> => {
    try {
      const res = await api.cancelBooking(b.bookingRef, true);
      await refreshWorkspaceData();
      showToast(res.message);
      return res.booking || null;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cancellation failed', 'error');
      return null;
    }
  };

  const handleMarkNotifRead = async (id: string) => {
    const res = await api.markNotificationRead(id);
    setNotifications(res.notifications);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#07111E] dark:text-slate-100 transition-colors duration-200">
      <Navbar
        activeSection={section}
        onNavigate={handleNavigate}
        language={language}
        onChangeLanguage={(l) => void handleChangeLanguage(l)}
        isDark={isDark}
        onToggleDark={() => setIsDark((v) => !v)}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        notifications={notifications}
        onMarkNotificationRead={(id) => void handleMarkNotifRead(id)}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {section === 'home' && (
              <HomeView
                destinations={destinations}
                language={language}
                onChangeLanguage={(l) => void handleChangeLanguage(l)}
                onRunVoiceCommand={handleRunVoiceCommand}
                onNavigate={handleNavigate}
                onSelectDestination={handleSelectDestination}
                onOpenInfo={(topic) => setInfoTopic(topic)}
                isDark={isDark}
              />
            )}

            {section === 'assistant' && (
              <VoiceAssistantView
                language={language}
                onChangeLanguage={(l) => void handleChangeLanguage(l)}
                noScreensMode={noScreensMode}
                onToggleNoScreens={setNoScreensMode}
                queuedCommand={queuedVoiceCommand}
                onClearQueuedCommand={() => setQueuedVoiceCommand(null)}
                onRequestBookingApproval={setPendingBooking}
                onQuickModifyBooking={handleQuickModify}
                onQuickCancelBooking={handleQuickCancel}
                lastVerifiedBooking={lastVerifiedBooking}
                onDataMutated={() => void refreshWorkspaceData()}
              />
            )}

            {section === 'explore' && (
              <ExploreView
                destinations={destinations}
                initialDestination={selectedExploreDest}
                onRequestBookingApproval={setPendingBooking}
                onGenerateItinerary={(orig, dest) => void handleGenerateItineraryFromExplore(orig, dest)}
                onToast={showToast}
              />
            )}

            {(section === 'trips' || section === 'bookings') && (
              <TripsAndBookingsView
                mode={section}
                onSwitchMode={(m) => setSection(m)}
                itineraries={itineraries}
                bookings={bookings}
                destinations={destinations}
                onRefresh={() => void refreshWorkspaceData()}
                onToast={showToast}
                onRequestBookingApproval={setPendingBooking}
              />
            )}

            {(section === 'budget' || section === 'group') && (
              <BudgetAndGroupView
                mode={section}
                onSwitchMode={(m) => setSection(m)}
                budget={budget}
                groups={groups}
                destinations={destinations}
                onRefresh={() => void refreshWorkspaceData()}
                onToast={showToast}
              />
            )}

            {section === 'mcp' && <McpHubView onDataMutated={() => void refreshWorkspaceData()} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <BookingApprovalModal
        preview={pendingBooking}
        language={language}
        loading={bookingBusy}
        onApprove={(overspendApproved) => void handleApprovePendingBooking(overspendApproved)}
        onCancel={() => setPendingBooking(null)}
      />

      <AuthModal
        open={authModalOpen}
        user={user}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(u) => {
          setUser(u);
          setLanguage(u.preferredLanguage);
          void refreshWorkspaceData();
          showToast(`Signed in as ${u.name}`);
        }}
      />

      <InfoModal topic={infoTopic} onClose={() => setInfoTopic(null)} />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs font-semibold ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100'
              : 'bg-white dark:bg-slate-900 border-teal-300 dark:border-teal-800 text-slate-900 dark:text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
