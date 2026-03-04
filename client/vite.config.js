import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    proxy: {
      // Proxy WebSocket connections to the game server
      '/': {
        target: 'ws://localhost:3000',
        ws: true,
      }
    }
  }
});
