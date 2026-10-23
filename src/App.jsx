import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { initTheme } from '@/lib/theme';
import { TabNavigationProvider } from '@/lib/TabNavigationContext';
import { AnimatePresence, motion } from 'framer-motion';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
// Pages are lazy-loaded so each route ships in its own chunk.
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const ManpowerList = lazy(() => import('@/pages/ManpowerList'));
const ManpowerForm = lazy(() => import('@/pages/ManpowerForm'));
const ManpowerProfile = lazy(() => import('@/pages/ManpowerProfile'));
const Organization = lazy(() => import('@/pages/Organization'));
const Roles = lazy(() => import('@/pages/Roles'));
const Responsibilities = lazy(() => import('@/pages/Responsibilities'));
const Sectors = lazy(() => import('@/pages/Sectors'));
const ManpowerTypes = lazy(() => import('@/pages/ManpowerTypes'));
const ManpowerStatusDetail = lazy(() => import('@/pages/ManpowerStatusDetail'));
const SearchPage = lazy(() => import('@/pages/SearchPage'));
const Reports = lazy(() => import('@/pages/Reports'));
const Settings = lazy(() => import('@/pages/Settings'));
const Library = lazy(() => import('@/pages/Library'));
const Centers = lazy(() => import('@/pages/Centers'));
const UnitView = lazy(() => import('@/pages/UnitView'));

// Event pages share one chunk via a barrel module.
const loadEvents = () => import('@/pages/events');
const EventDashboard = lazy(() => loadEvents().then((m) => ({ default: m.EventDashboard })));
const InternalEvents = lazy(() => loadEvents().then((m) => ({ default: m.InternalEvents })));
const ExternalEvents = lazy(() => loadEvents().then((m) => ({ default: m.ExternalEvents })));
const EventForm = lazy(() => loadEvents().then((m) => ({ default: m.EventForm })));
const EventDetail = lazy(() => loadEvents().then((m) => ({ default: m.EventDetail })));
const EventRegistrations = lazy(() => loadEvents().then((m) => ({ default: m.EventRegistrations })));
const EventAttendance = lazy(() => loadEvents().then((m) => ({ default: m.EventAttendance })));
const EventCommunication = lazy(() => loadEvents().then((m) => ({ default: m.EventCommunication })));
const EventRaffle = lazy(() => loadEvents().then((m) => ({ default: m.EventRaffle })));
const EventFeedback = lazy(() => loadEvents().then((m) => ({ default: m.EventFeedback })));
const EventNotes = lazy(() => loadEvents().then((m) => ({ default: m.EventNotes })));
const EventReports = lazy(() => loadEvents().then((m) => ({ default: m.EventReports })));
const EventSettings = lazy(() => loadEvents().then((m) => ({ default: m.EventSettings })));
const PublicRegister = lazy(() => loadEvents().then((m) => ({ default: m.PublicRegister })));
const PublicFeedback = lazy(() => loadEvents().then((m) => ({ default: m.PublicFeedback })));
// Add page imports here
const Meetings = lazy(() => import('@/pages/Meetings'));
const SessionSetup = lazy(() => import('@/pages/SessionSetup'));

const PageSpinner = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-foreground"></div>
  </div>
);

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const location = useLocation();

  // Apply the stored theme (following system preference for 'system') on initial load.
  useEffect(() => initTheme(), []);

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Suspense fallback={<PageSpinner />}>
      <TabNavigationProvider>
      <AnimatePresence initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          <Routes location={location}>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/events/register/:id" element={<PublicRegister />} />
      <Route path="/events/feedback/:id" element={<PublicFeedback />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<Layout />}>
          <Route path="/" element={<UnitView />} />
          <Route path="/manpower" element={<ManpowerList />} />
          <Route path="/manpower/new" element={<ManpowerForm />} />
          <Route path="/manpower/:id" element={<ManpowerProfile />} />
          <Route path="/manpower/:id/edit" element={<ManpowerForm />} />
          <Route path="/organization" element={<Organization />} />
          <Route path="/library" element={<Library />} />
          <Route path="/centers" element={<Centers />} />
          <Route path="/unit-view" element={<UnitView />} />
          <Route path="/roles" element={<Roles />} />
          <Route path="/responsibilities" element={<Responsibilities />} />
          <Route path="/sectors" element={<Sectors />} />
          <Route path="/manpower-types" element={<ManpowerTypes />} />
          <Route path="/manpower-status/:id" element={<ManpowerStatusDetail />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/events" element={<EventDashboard />} />
          <Route path="/events/internal" element={<InternalEvents />} />
          <Route path="/events/external" element={<ExternalEvents />} />
          <Route path="/events/new" element={<EventForm />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/events/:id/edit" element={<EventForm />} />
          <Route path="/events/registrations" element={<EventRegistrations />} />
          <Route path="/events/attendance" element={<EventAttendance />} />
          <Route path="/events/communication" element={<EventCommunication />} />
          <Route path="/events/raffle" element={<EventRaffle />} />
          <Route path="/events/feedback" element={<EventFeedback />} />
          <Route path="/events/notes" element={<EventNotes />} />
          <Route path="/events/reports" element={<EventReports />} />
          <Route path="/events/settings" element={<EventSettings />} />
          <Route path="/meetings" element={<Meetings />} />
          <Route path="/session-setup" element={<SessionSetup />} />
        </Route>
      </Route>
            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
      </TabNavigationProvider>
    </Suspense>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        <SonnerToaster position="top-right" richColors />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App