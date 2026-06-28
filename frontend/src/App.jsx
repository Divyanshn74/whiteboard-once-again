import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Whiteboard from './pages/Whiteboard'
import ProtectedRoute from './components/ProtectedRoute'

/**
 * App routes.
 *
 *   /login          -> Auth (login mode)        (public)
 *   /register       -> Auth (register mode)     (public)
 *   /dashboard      -> Dashboard                (protected)
 *   /board/:id      -> Whiteboard editor        (protected)
 *   /               -> redirect based on auth
 *
 * Authenticated users visiting /login or /register are bounced to /dashboard.
 */
export default function App() {
  const { isAuthenticated, loading } = useAuth()

  return (
    <Routes>
      {/* Public auth routes — redirect to dashboard if already logged in */}
      <Route
        path="/login"
        element={
          isAuthenticated && !loading ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Auth />
          )
        }
      />
      <Route
        path="/register"
        element={
          isAuthenticated && !loading ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Auth />
          )
        }
      />

      {/* Protected routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/board/:id"
        element={
          <ProtectedRoute>
            <Whiteboard />
          </ProtectedRoute>
        }
      />

      {/* Root + fallback */}
      <Route
        path="/"
        element={
          loading ? null : isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
