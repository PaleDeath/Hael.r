import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // The services log a lot while developing. None of it belongs in the live site.
  esbuild: { pure: ['console.log'] },
})
