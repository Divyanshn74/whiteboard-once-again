import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',
  },
  server: {
    port: 5173,
    open: true,
    // Proxy API + WebSocket calls to the Spring Boot backend during
    // development so the browser can use relative paths (e.g. /api/auth/login
    // and the /ws STOMP endpoint) without CORS issues.
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      // Spring Boot SockJS endpoint — proxy both the HTTP handshake paths
      // (/ws/info, /ws/{server}/{session}/websocket) and upgrade traffic.
      '/ws': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
