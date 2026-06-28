import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import authApi from '../api/authApi'

/**
 * AuthContext provides app-wide authentication state:
 *   - the current user object (from localStorage / API)
 *   - login() and register() actions that persist the JWT
 *   - logout() that clears local state
 *
 * The JWT itself lives in localStorage under `token` and is read by the
 * Axios request interceptor (src/api/axiosClient.js).
 */
const AuthContext = createContext(null)

// Keys used in localStorage — kept in sync with the axios interceptor.
const TOKEN_KEY = 'token'
const USER_KEY = 'user'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // `loading` covers the initial synchronous hydration from localStorage so
  // protected routes don't flash the login page on a hard refresh.
  const [loading, setLoading] = useState(true)

  // On mount, hydrate any persisted auth state.
  useEffect(() => {
    try {
      const rawUser = localStorage.getItem(USER_KEY)
      const token = localStorage.getItem(TOKEN_KEY)
      if (rawUser && token) {
        setUser(JSON.parse(rawUser))
      }
    } catch (e) {
      // Corrupted storage — clear it out.
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
    } finally {
      setLoading(false)
    }
  }, [])

  /**
   * Persist token + user then update context state.
   * @param {{token:string,tokenType:string,userId:string,username:string}} res
   */
  const persistSession = (res) => {
    localStorage.setItem(TOKEN_KEY, res.token)
    const sessionUser = {
      userId: res.userId,
      username: res.username,
      tokenType: res.tokenType,
    }
    localStorage.setItem(USER_KEY, JSON.stringify(sessionUser))
    setUser(sessionUser)
  }

  const login = async (credentials) => {
    const res = await authApi.login(credentials)
    persistSession(res)
    return res
  }

  const register = async (payload) => {
    const res = await authApi.register(payload)
    persistSession(res)
    return res
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setUser(null)
  }

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      loading,
      login,
      register,
      logout,
    }),
    [user, loading]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * Convenience hook to consume the auth context.
 */
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an <AuthProvider>')
  }
  return ctx
}

export default AuthContext
