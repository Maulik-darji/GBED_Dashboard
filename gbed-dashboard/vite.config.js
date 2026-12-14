import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// BASE_PATH is the folder the site is served from:
// - Vercel / local: "/" (the default)
// - GitHub Pages:   "/<repository name>/", set by .github/workflows/deploy-pages.yml
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
})
