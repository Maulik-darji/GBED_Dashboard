// Lists and rules saved as one JSON value each: Supabase table app_settings (one
// row per key) once the database is connected, otherwise a file in .data/ (development).
//
// Several servers can save at the same moment (Vercel runs more than one, and the
// main and the personal site share the database). So a save only goes through if
// the row is still the one that was read; if not, it is read and changed again.
// A failed read always throws: it must never look like "nothing saved", or the
// next save would erase everything.
// Keep this file the same in gbed-dashboard and gbed-personal.
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { HttpError } from './http.js'
import { db, dbReady } from './supabase.js'

const TABLE = 'app_settings'
const onVercel = () => Boolean(process.env.VERCEL)

async function readFile(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT') return undefined
    throw err
  }
}

/** The saved value, or undefined when nothing was saved yet. Throws when it can't be read. */
export async function readSetting(key, file) {
  if (dbReady()) return (await db(TABLE, { query: { select: 'value', key: `eq.${key}`, limit: 1 } }))[0]?.value
  return onVercel() ? undefined : readFile(file)
}

async function changeInDb(key, change) {
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * attempt))
    const row = (await db(TABLE, { query: { select: 'value,updated_at', key: `eq.${key}`, limit: 1 } }))[0]
    const value = await change(row?.value)
    const updated_at = new Date().toISOString()
    if (row) {
      const saved = await db(TABLE, { method: 'PATCH', query: { key: `eq.${key}`, updated_at: `eq.${row.updated_at}` }, body: { value, updated_at } })
      if (saved?.length) return value
    } else {
      try {
        await db(TABLE, { method: 'POST', body: { key, value, updated_at } })
        return value
      } catch (err) {
        if (err.message !== 'database 409') throw err // 409: someone else just made the row
      }
    }
  }
  throw new HttpError(503, 'Too many people are saving right now. Try again.')
}

const queues = new Map()
/**
 * Change a saved value. `change(current)` returns the new value; it may run more
 * than once, so it must only work out the new value (or throw).
 * @param {string} noStore shown when there is nowhere to save
 */
export function changeSetting(key, file, change, noStore = 'Saving needs the database, which is not connected yet.') {
  const run = (queues.get(key) || Promise.resolve()).then(async () => {
    if (dbReady()) return changeInDb(key, change)
    if (onVercel()) throw new HttpError(503, noStore)
    const value = await change(await readFile(file))
    await fs.mkdir(path.dirname(file), { recursive: true })
    const tmp = `${file}.${randomUUID()}.tmp`
    await fs.writeFile(tmp, JSON.stringify(value, null, 2), { mode: 0o600 })
    await fs.rename(tmp, file)
    return value
  })
  queues.set(key, run.catch(() => {}))
  return run
}
