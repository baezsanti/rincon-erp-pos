import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'

export default defineConfig({
  plugins: [
    react(),
    basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'El Rincón del Sabor POS',
        short_name: 'RinconPOS',
        description: 'Punto de Venta Indestructible',
        theme_color: '#00b894',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' }
        ]
      }
    })
  ],
  server: {
    host: '0.0.0.0', // Expone Vite a toda la red (para tu celular)
    port: 5173,
    proxy: {
      '/api': {
        // 👇 EL BLINDAJE: Vite buscará a FastAPI internamente
        target: 'http://127.0.0.1:8000', 
        changeOrigin: true,
        secure: false
      }
    }
  }
})