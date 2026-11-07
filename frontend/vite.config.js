import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Same-origin proxy so the browser never hits LLM CORS walls.
      // Points at Strata (:8080). Swap target for LM Studio/Ollama if needed.
      '/llm': {
        target: 'http://localhost:8080',
        rewrite: (p) => p.replace(/^\/llm/, '/v1'),
      },
    },
  },
})
