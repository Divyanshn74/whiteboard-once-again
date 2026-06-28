import axios from 'axios'

/**
 * Pre-configured Axios instance for the Visual Whiteboard REST API.
 *
 * A request interceptor automatically attaches the JWT (stored in localStorage
 * under `token`) to every outgoing request as `Authorization: Bearer <token>`.
 * A response interceptor centralises 401 handling by clearing stale auth state
 * and redirecting to the login screen.
 */
const axiosClient = axios.create({
  // VITE_API_BASE_URL is empty by default in development so requests are
  // proxied to the Spring Boot backend via Vite (see vite.config.js).
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

/**
 * REQUEST interceptor — attach the JWT from local storage.
 */
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

/**
 * RESPONSE interceptor — handle auth failures globally.
 */
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // 401 Unauthorized => token is missing, invalid or expired.
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      // Avoid redirect loops when already on a public route.
      if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/login') &&
        !window.location.pathname.startsWith('/register')
      ) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default axiosClient
