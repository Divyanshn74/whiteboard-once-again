import { Client } from '@stomp/stompjs'
import SockJS from 'sockjs-client'

/**
 * wsClient — STOMP-over-WebSocket connection manager (Sprint 3).
 *
 * Wraps @stomp/stompjs + a SockJS transport so the React whiteboard can:
 *   - connect to the Spring Boot `/ws` endpoint with the JWT,
 *   - subscribe to `/topic/board/{boardId}` to receive live deltas,
 *   - publish deltas to `/app/board/{boardId}` for broadcast.
 *
 * The manager is deliberately framework-agnostic (no React imports) so it can
 * be driven from a useEffect cleanup in WhiteboardComponent. It exposes a
 * small imperative API:
 *
 *   connect({ boardId, token, username, onDelta, onStatus })
 *   send(delta)
 *   disconnect()
 *
 * Connection status is reported via onStatus with one of:
 *   'connecting' | 'connected' | 'disconnected' | 'error'
 *
 * Reconnection is handled by @stomp/stompjs' built-in retry (reconnectDelay),
 * so transient network drops recover automatically.
 */

const WS_BASE_URL =
  import.meta.env.VITE_WS_URL || `${window.location.origin}/ws`

/**
 * Create a STOMP client bound to a single board session.
 *
 * @param {object} opts
 * @param {string} opts.boardId   board to subscribe to
 * @param {string} opts.token     JWT (sent as Bearer on CONNECT + ?token for SockJS)
 * @param {string} opts.username  sender id for loop-prevention
 * @param {(delta:object)=>void} opts.onDelta   inbound board deltas
 * @param {(status:string)=>void} [opts.onStatus] connection status changes
 * @returns {{send:(d:object)=>void, disconnect:()=>void, getStatus:()=>string}}
 */
export function createBoardSocket({ boardId, token, username, onDelta, onStatus }) {
  let status = 'disconnected'
  let subscription = null

  const setStatus = (next) => {
    status = next
    onStatus?.(next)
  }

  // SockJS cannot attach custom headers to the HTTP upgrade, so the JWT is
  // passed as a query parameter that JwtHandshakeInterceptor reads.
  const sockjsUrl = `${WS_BASE_URL}?token=${encodeURIComponent(token || '')}`

  const client = new Client({
    // SockJS as the transport; @stomp/stompjs speaks STOMP over it.
    webSocketFactory: () => new SockJS(sockjsUrl),
    // Authenticate the CONNECT frame (read by JwtChannelInterceptor).
    connectHeaders: {
      Authorization: token ? `Bearer ${token}` : '',
    },
    // Heartbeats keep NAT/firewall timeouts from dropping idle sockets.
    heartbeatIncoming: 15000,
    heartbeatOutgoing: 15000,
    // Auto-reconnect after transient failures.
    reconnectDelay: 2500,
    // Don't hammer the server if the very first connect fails repeatedly.
    maxReconnectAttempts: 8,
    debug: () => {}, // silence STOMP debug logs in production
  })

  client.onConnect = () => {
    setStatus('connected')
    subscription = client.subscribe(`/topic/board/${boardId}`, (frame) => {
      try {
        const delta = JSON.parse(frame.body)
        onDelta?.(delta)
      } catch (err) {
        // Ignore malformed payloads — never let a bad frame crash the editor.
        console.warn('[ws] malformed board delta ignored', err)
      }
    })
  }

  client.onStompError = (frame) => {
    console.error('[ws] STOMP error', frame.headers['message'], frame.body)
    setStatus('error')
  }

  client.onWebSocketError = (evt) => {
    console.warn('[ws] socket error', evt)
    setStatus('error')
  }

  client.onWebSocketClose = () => {
    if (status !== 'error') setStatus('disconnected')
  }

  // Begin the connection lifecycle.
  setStatus('connecting')
  client.activate()

  /**
   * Publish a delta to the board's application destination. The backend
   * republishes to Redis which fans out to all subscribers.
   *
   * A unique nonce is attached so the originating client can recognise and
   * drop its own echo (loop prevention in WhiteboardComponent).
   */
  const send = (delta) => {
    if (!client.connected) return
    const payload = {
      ...delta,
      boardId,
      senderId: username,
      nonce: `${username}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    }
    client.publish({
      destination: `/app/board/${boardId}`,
      body: JSON.stringify(payload),
    })
  }

  const disconnect = () => {
    if (subscription) {
      try {
        subscription.unsubscribe()
      } catch (_) {
        /* already gone */
      }
      subscription = null
    }
    try {
      client.deactivate()
    } catch (_) {
      /* noop */
    }
    setStatus('disconnected')
  }

  return {
    send,
    disconnect,
    getStatus: () => status,
  }
}

export default { createBoardSocket }
