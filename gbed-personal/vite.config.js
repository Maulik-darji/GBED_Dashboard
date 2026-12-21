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
// vercel.json, one file answers everything under each of these prefixes.
const GROUPED = ['social/linkedin', 'auth', 'ai']
function localApi(load) {
  const root = path.resolve('api')
  return async (req, res) => {
    const pathname = new URL(req.originalUrl || req.url, 'http://local').pathname
    const route = pathname.replace(/^.*?\/api\//, '')
    // Anything under /api that isn't a route is a 404 (never the source files)
    const group = GROUPED.find((g) => route.startsWith(`${g}/`))
    const file = path.join(root, `${group || route}.js`)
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

// Posts the scheduler finds due are published every SCHEDULER_SECONDS while
// `npm run dev` (or `npm run preview`) is running, even with no browser open.
// On Vercel the same job is api/social/run-due.js, called by a cron.
function startScheduler(load) {
  const seconds = Math.max(Number(process.env.SCHEDULER_SECONDS) || 30, 10)
  if (process.env.SCHEDULER_ENABLED === 'false') return
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      const { runDue } = await load(path.resolve('api/_lib/queue.js'))
      await runDue()
    } catch (err) {
      console.error('[scheduler]', err)
    } finally {
      running = false
    }
  }
  const timer = setInterval(tick, seconds * 1000)
  timer.unref?.()
  setTimeout(tick, 3000).unref?.()
}

// BASE_PATH is the folder the site is served from. This personal copy lives at
// "/personal/" so it never clashes with the company dashboard at "/".
// It runs on its own port (5174) next to the company one (5173).
export default defineConfig(({ mode }) => {
  // Server secrets go to the api/ functions only (process.env), never to the
  // browser bundle: Vite only exposes variables that start with VITE_.
  // Settings already in the shell win. Settings from the .env files are applied
  // again whenever Vite reloads, so an edited or removed value takes effect
  // without stopping `npm run dev`.
  const fromFile = (globalThis.__gbedEnvFromFile ??= new Set())
  // loadEnv prefers a value already in process.env over the file, so take out
  // the ones the file put there last time before reading it again.
  for (const k of fromFile) delete process.env[k]
  const serverEnv = loadEnv(mode, process.cwd(), '')
  for (const k of fromFile) if (!(k in serverEnv)) fromFile.delete(k)
  for (const [k, v] of Object.entries(serverEnv)) {
    if (k in process.env && !fromFile.has(k)) continue
    process.env[k] = v
    fromFile.add(k)
  }
  const base = (process.env.BASE_PATH || '/personal/').replace(/\/?$/, '/')
  process.env.BASE_PATH = base

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'gbed-local-api',
        configureServer(server) {
          server.middlewares.use(`${base}api`, localApi((file) => server.ssrLoadModule(file)))
          startScheduler((file) => server.ssrLoadModule(file))
        },
        configurePreviewServer(server) {
          server.middlewares.use(`${base}api`, localApi((file) => import(pathToFileURL(file).href)))
          startScheduler((file) => import(pathToFileURL(file).href))
        },
      },
    ],
    preview: { port: 4174 },
    build: {
      sourcemap: false, // don't publish readable source
      target: 'es2022',
    },
    server: {
      port: 5174,
      strictPort: true,
      // A pattern with a "/" is compared with the full path, so these start at this folder
      fs: { deny: ['.env', '.env.*', '*.local', ...['api', 'scripts', '.data'].map((d) => `${process.cwd()}/${d}/**`)] },
    },
  }
})
