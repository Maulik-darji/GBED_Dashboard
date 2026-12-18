import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

// Runs the serverless functions in api/ inside the local dev server, so
// `npm run dev` behaves like Vercel. In production Vercel runs them itself.
// Only paths made of lowercase letters, digits, "-" and "/" are routed, and
// nothing in a folder starting with "_" (helpers, never routes). As in
// vercel.json, api/auth.js answers everything under /api/auth/.
function localApi(load) {
  const root = path.resolve('api')
  return async (req, res) => {
    const pathname = new URL(req.originalUrl || req.url, 'http://local').pathname
    const route = pathname.replace(/^\/api\//, '')
    // Anything under /api that isn't a route is a 404 (never the source files)
    const file = path.join(root, `${route.startsWith('auth/') ? 'auth' : route}.js`)
    if (!/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(route) || !file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'application/json')
      return res.end('{"error":"Not found"}')
    }
    try {
      const mod = await load(file)
      await mod.default(req, res)
    } catch (err) {
      console.error(err)
      if (!res.headersSent) res.statusCode = 500
      res.end()
    }
  }
}

// BASE_PATH is the folder the site is served from:
// - Vercel / local: "/" (the default)
// - GitHub Pages:   "/<repository name>/", set by .github/workflows/deploy-pages.yml
export default defineConfig(({ mode }) => {
  // Server secrets go to the api/ functions only (process.env), never to the
  // browser bundle: Vite only exposes variables that start with VITE_.
  // Settings already in the shell win. Settings from the .env files are applied
  // again whenever Vite reloads, so an edited or removed value takes effect
  // without stopping `npm run dev`. loadEnv prefers a value already in
  // process.env over the file, so the file's values from last time come out first.
  const fromFile = (globalThis.__gbedEnvFromFile ??= new Set())
  for (const k of fromFile) delete process.env[k]
  const serverEnv = loadEnv(mode, process.cwd(), '')
  for (const k of fromFile) if (!(k in serverEnv)) fromFile.delete(k)
  for (const [k, v] of Object.entries(serverEnv)) {
    if (k in process.env && !fromFile.has(k)) continue
    process.env[k] = v
    fromFile.add(k)
  }

  return {
    base: process.env.BASE_PATH || '/',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'gbed-local-api',
        configureServer(server) {
          server.middlewares.use('/api', localApi((file) => server.ssrLoadModule(file)))
        },
        configurePreviewServer(server) {
          server.middlewares.use('/api', localApi((file) => import(pathToFileURL(file).href)))
        },
      },
    ],
    build: {
      sourcemap: false, // don't publish readable source
      target: 'es2022',
    },
    server: {
      // A pattern with a "/" is compared with the full path, so these start at this folder
      fs: { deny: ['.env', '.env.*', '*.local', ...['api', 'scripts', '.data'].map((d) => `${process.cwd()}/${d}/**`)] },
    },
  }
})
