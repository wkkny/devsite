import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { agentFiles } from './vite/agent-files.ts'

export default {
  plugins: [react(), tailwindcss(), agentFiles()],
  build: {
    rolldownOptions: {
      output: {
        // Keep React in its own long-lived chunk and let Rolldown's module graph split lazy
        // features (like Motion's domMax layout engine) out of the initial load automatically.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'torph', test: /node_modules[\\/]torph[\\/]/ },
            { name: 'shared', test: /node_modules[\\/](cn|react-icons[\\/]lib)[\\/]|src[\\/](data\.ts|lib[\\/])/ },
          ],
        },
      },
    },
  },
  server: {
    // Vite serves no /api routes, so read the live visitor count from production.
    // Local pages only read; the function ignores counts outside production anyway.
    proxy: {
      '/api/visitors': { target: 'https://www.wkkny.tech', changeOrigin: true },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
}
