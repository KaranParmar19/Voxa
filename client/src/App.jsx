import { roomDestination } from './utils/roomDestination';
import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import NextSmoothScroll from './components/NextSmoothScroll';
import RoamingVoxaBuddy from './components/RoamingVoxaBuddy';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Docs from './pages/Docs';
import Changelog from './pages/Changelog';
import Settings from './pages/Settings';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import NotFound from './pages/NotFound';

// Code-split heavy workspace dependencies (Fabric.js & Monaco) for fast initial load
const Room = lazy(() => import('./pages/Room'));

// Protected Route: redirect to login if not logged in
function ProtectedRoute({ children }) {
  const { pathname, search } = useLocation();
  const match = pathname.match(/^\/(?:room|join)\/([a-z0-9]{6})\/?$/i);
  const invite = pathname.startsWith('/join/') ? '&invite=' + encodeURIComponent(new URLSearchParams(search).get('invite') || '') : '';
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-paper)]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-11 h-11 rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] border border-[var(--color-rule)] flex items-center justify-center">
            <svg className="w-5 h-5 text-[var(--color-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <p className="text-sm text-[var(--color-muted)] font-mono">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return user ? children : <Navigate to={match ? "/login?room=" + match[1] + invite : "/login"} replace />;
}

// Public Route: redirect to dashboard if already logged in
function PublicRoute({ children }) {
  const { search } = useLocation();
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to={roomDestination(search)} replace /> : children;
}

// OAuth callback route: waits while AuthProvider exchanges code/token, then routes cleanly
function OAuthCallbackRoute() {
  const { search } = useLocation();
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-paper)]">
        <p role="status" className="text-sm text-[var(--color-muted)] font-mono">
          Completing sign-in...
        </p>
      </div>
    );
  }
  return user ? <Navigate to={roomDestination(search)} replace /> : <Navigate to="/login" replace />;
}

function SmoothScrollShell({ children }) {
  const location = useLocation();
  const isRoomWorkspace =
    location.pathname.startsWith('/room/') ||
    location.pathname.startsWith('/join/');

  return (
    <NextSmoothScroll
      disabled={isRoomWorkspace}
      intensity={location.pathname === '/' ? 6.5 : 10}
      easing="default"
      orientation="vertical"
      wheelMultiplier={1}
      touchMultiplier={1}
      smoothTouch={false}
      respectReducedMotion={true}
      resetScrollOnPageChange={true}
      smoothAnchors={true}
      anchorOffset={16}
      preventSelectors="dialog, .studio-tour-card, .desk-dialog, .chat-scroll, .chat-messages-scroll, .bench-messages, .vx-code-pre, .monaco-editor, [data-lenis-prevent], [role='dialog']"
      showProgress={true}
      progressColor="#F23B13"
      progressHeight={3}
      progressPosition="top"
      showScrollTop={true}
      scrollTopThreshold={420}
      scrollTopCorner="bottom-right"
      scrollTopColor="#0C0C0E"
      scrollTopIconColor="#FAF4EC"
      scrollTopSize={46}
      scrollTopRadius={12}
      scrollTopOffset={24}
    >
      {children}
      <RoamingVoxaBuddy />
    </NextSmoothScroll>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <ToastProvider>
          <SmoothScrollShell>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/auth/callback" element={<OAuthCallbackRoute />} />
              <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
              <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
              <Route path="/docs" element={<Docs />} />
              <Route path="/changelog" element={<Changelog />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <Settings />
                  </ProtectedRoute>
                }
              />
              <Route path="/join/:roomId" element={
                <ProtectedRoute><Suspense fallback={<p>Opening invite…</p>}><Room /></Suspense></ProtectedRoute>
              } />
              <Route
                path="/room/:roomId"
                element={
                  <ProtectedRoute>
                    <Suspense fallback={
                      <div className="min-h-screen flex items-center justify-center bg-[var(--color-paper)]">
                        <p className="text-sm text-[var(--color-muted)] font-mono">Connecting to room...</p>
                      </div>
                    }>
                      <Room />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </SmoothScrollShell>
        </ToastProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
