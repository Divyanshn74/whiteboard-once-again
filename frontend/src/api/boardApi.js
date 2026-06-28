import axiosClient from './axiosClient'

/**
 * Board API — wraps the JWT-protected /api/boards endpoints.
 *
 * All requests carry the JWT automatically via the axios interceptor.
 *
 * BoardResponse shape:
 *   { id, ownerId, title, canvasState, createdAt, updatedAt }
 */
const boardApi = {
  /**
   * List all boards owned by the authenticated user.
   * @returns {Promise<Array>}
   */
  list() {
    return axiosClient.get('/api/boards').then((r) => r.data)
  },

  /**
   * Fetch a single board by id.
   * @param {string} id
   * @returns {Promise<object>}
   */
  get(id) {
    return axiosClient.get(`/api/boards/${id}`).then((r) => r.data)
  },

  /**
   * Create a new (empty) board.
   * @param {{ title: string, canvasState?: string }} payload
   * @returns {Promise<object>}
   */
  create(payload) {
    return axiosClient.post('/api/boards', payload).then((r) => r.data)
  },

  /**
   * Update a board's title and/or canvas state.
   * @param {string} id
   * @param {{ title: string, canvasState?: string }} payload
   * @returns {Promise<object>}
   */
  update(id, payload) {
    return axiosClient.put(`/api/boards/${id}`, payload).then((r) => r.data)
  },

  /**
   * Delete a board.
   * @param {string} id
   * @returns {Promise<void>}
   */
  remove(id) {
    return axiosClient.delete(`/api/boards/${id}`).then((r) => r.data)
  },
}

export default boardApi
