import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * Authentication screen handling both Login and Register flows.
 *
 * The active mode is driven by the route (/login vs /register) so the two
 * links stay in sync with the URL. Validation mirrors the backend rules:
 *   - username: 3–30 chars
 *   - email: valid email (register only)
 *   - password: >= 6 chars
 *
 * On success the JWT is persisted by AuthContext and the user is redirected
 * to the page they came from (or the dashboard).
 */
export default function Auth() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login, register } = useAuth()

  const isRegister = location.pathname === '/register'

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    // clear field error on edit
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const validate = () => {
    const next = {}
    if (!form.username || form.username.trim().length < 3) {
      next.username = 'Username must be at least 3 characters.'
    } else if (form.username.length > 30) {
      next.username = 'Username must be at most 30 characters.'
    }
    if (isRegister) {
      if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        next.email = 'Please enter a valid email address.'
      }
    }
    if (!form.password || form.password.length < 6) {
      next.password = 'Password must be at least 6 characters.'
    }
    return next
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')

    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSubmitting(true)
    try {
      if (isRegister) {
        await register({
          username: form.username.trim(),
          email: form.email.trim(),
          password: form.password,
        })
      } else {
        await login({
          username: form.username.trim(),
          password: form.password,
        })
      }
      // Redirect to intended destination or dashboard.
      const dest = location.state?.from?.pathname || '/dashboard'
      navigate(dest, { replace: true })
    } catch (err) {
      // Spring returns validation errors as a 400 with a message, or
      // 401 for bad credentials.
      const status = err.response?.status
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (status === 409 || status === 400
          ? 'That username or email is already taken.'
          : status === 401
          ? 'Invalid username or password.'
          : 'Something went wrong. Please try again.')
      setServerError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-slate-100 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-7 w-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18M9 21V9" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-slate-800">
            Visual Whiteboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isRegister
              ? 'Create an account to start drawing.'
              : 'Sign in to access your boards.'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {/* Mode toggle */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <Link
              to="/login"
              className={`rounded-md py-2 text-center text-sm font-medium transition ${
                !isRegister
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Login
            </Link>
            <Link
              to="/register"
              className={`rounded-md py-2 text-center text-sm font-medium transition ${
                isRegister
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Register
            </Link>
          </div>

          {serverError && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Field
              label="Username"
              name="username"
              value={form.username}
              onChange={handleChange}
              error={errors.username}
              placeholder="alice"
              autoComplete="username"
            />

            {isRegister && (
              <Field
                label="Email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                error={errors.email}
                placeholder="alice@example.com"
                autoComplete="email"
              />
            )}

            <Field
              label="Password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              error={errors.password}
              placeholder="••••••••"
              autoComplete={
                isRegister ? 'new-password' : 'current-password'
              }
            />

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Please wait…'
                : isRegister
                ? 'Create account'
                : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {isRegister ? (
              <>
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-medium text-brand-600 hover:text-brand-700"
                >
                  Sign in
                </Link>
              </>
            ) : (
              <>
                Don&apos;t have an account?{' '}
                <Link
                  to="/register"
                  className="font-medium text-brand-600 hover:text-brand-700"
                >
                  Register
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  )
}

/**
 * Reusable labelled input field with error display.
 */
function Field({ label, name, error, ...props }) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        className={`block w-full rounded-md border px-3 py-2 text-sm shadow-sm transition focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
            : 'border-slate-300 focus:border-brand-500 focus:ring-brand-200'
        }`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
