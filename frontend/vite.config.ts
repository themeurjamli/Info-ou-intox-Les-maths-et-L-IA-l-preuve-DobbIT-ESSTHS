import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// En local : le backend Spring Boot est exposé sur 8081 (8080 occupé par Oracle Listener sous Windows).
const target = process.env.VITE_API_TARGET ?? 'http://localhost:8081'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
    proxy: { '/api': { target, changeOrigin: true } },
    // Les médias lourds (vidéo, PDF) ne sont pas surveillés : un fichier en cours d'écriture faisait planter le serveur.
    watch: { ignored: ['**/public/**/*.mp4', '**/public/**/*.pdf'] },
  },
})
