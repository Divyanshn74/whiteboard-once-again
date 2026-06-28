import axiosClient from './axiosClient'

/**
 * Authentication API — wraps the public /api/auth endpoints.
 *
 * Both register() and login() return an AuthResponse:
 *   { token, tokenType, userId, username }
 */
const authApi = {
  /**
   * Register a new user.
   * @param {{ username: string, email: string, password: string }} payload
   * @returns {Promise<{token:string,tokenType:string,userId:string,username:string}>}
   */
  register(payload) {
    return axiosClient.post('/api/auth/register', payload).then((r) => r.data)
  },

  /**
   * Authenticate an existing user.
   * @param {{ username: string, password: string }} payload
   * @returns {Promise<{token:string,tokenType:string,userId:string,username:string}>}
   */
  login(payload) {
    return axiosClient.post('/api/auth/login', payload).then((r) => r.data)
  },
}

export default authApi
