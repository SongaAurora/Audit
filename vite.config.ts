import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true, // Allow Vite to be accessed from the network
    allowedHosts: [
      '.ngrok-free.app',    // Add ngrok host wildcard
      '.trycloudflare.com', // Add Cloudflare Tunnel host wildcard
    ],
  },
});