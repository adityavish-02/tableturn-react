import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Header from './components/Header.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import ScrollThumb from './components/ScrollThumb.jsx';
import { useRealtimeSync } from './hooks/useRealtimeSync.js';
import MyWait from './pages/guest/MyWait.jsx';
import Floor from './pages/host/Floor.jsx';
import Waitlist from './pages/host/Waitlist.jsx';
import Login from './pages/Login.jsx';
import Board from './pages/manager/Board.jsx';
import Events from './pages/manager/Events.jsx';
import Settings from './pages/manager/Settings.jsx';
import Users from './pages/manager/Users.jsx';
import Welcome from './pages/Welcome.jsx';
import { useAuth } from './state/AuthContext.jsx';

export default function App() {
  const { pathname } = useLocation();
  const { isAuthenticated, auth } = useAuth();
  const token = auth?.accessToken;
  const staffSync = useRealtimeSync({
    path: token ? `/stream/staff?token=${encodeURIComponent(token)}` : null,
    enabled: Boolean(isAuthenticated && token),
  });

  return (
    <div className="app">
      <Header connectionStatus={staffSync} />
      <ScrollThumb />
      <ErrorBoundary>
        {/* The key restarts the page's entrance animation on every navigation. */}
        <main className="main" key={pathname}>
          <Routes>
            <Route path="/" element={<Welcome />} />
            <Route path="/login" element={<Login />} />
            <Route path="/guest" element={<MyWait />} />

            <Route path="/host" element={<Navigate to="/host/floor" replace />} />
            <Route
              path="/host/floor"
              element={
                <RequireAuth roles={['host', 'staff', 'manager']}>
                  <Floor mode="host" />
                </RequireAuth>
              }
            />
            <Route
              path="/host/waitlist"
              element={
                <RequireAuth roles={['host', 'staff', 'manager']}>
                  <Waitlist />
                </RequireAuth>
              }
            />
            <Route
              path="/staff"
              element={
                <RequireAuth roles={['host', 'staff', 'manager']}>
                  <Floor mode="staff" />
                </RequireAuth>
              }
            />

            <Route path="/manager" element={<Navigate to="/manager/board" replace />} />
            <Route
              path="/manager/board"
              element={
                <RequireAuth roles={['manager']}>
                  <Board />
                </RequireAuth>
              }
            />
            <Route
              path="/manager/events"
              element={
                <RequireAuth roles={['manager']}>
                  <Events />
                </RequireAuth>
              }
            />
            <Route
              path="/manager/settings"
              element={
                <RequireAuth roles={['manager']}>
                  <Settings />
                </RequireAuth>
              }
            />
            <Route
              path="/manager/users"
              element={
                <RequireAuth roles={['manager']}>
                  <Users />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </ErrorBoundary>
    </div>
  );
}
