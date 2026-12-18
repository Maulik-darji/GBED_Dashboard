// Names people chose for themselves (account menu → "Change name").
//
// Accounts added in the dashboard keep their name in the accounts store. The
// built-in people come from the GBED_USERS setting, which the dashboard cannot
// change, so a new name for them is saved here and used instead:
// Supabase table app_settings (key 'names'), or .data/names.json (development).
// Keep this file the same in gbed-dashboard and gbed-personal.
import path from 'node:path'
import { HttpError } from './http.js'
import { log } from './log.js'
import { changeSetting, readSetting } from './settings.js'

// Letters (any language), spaces and a few name characters
export const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{0,79}$/u

/** Check and tidy a name someone typed. */
export function cleanName(raw) {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : ''
  if (name.length < 2 || !NAME.test(name)) throw new HttpError(400, 'Enter your full name, using letters only.')
  return name
}

const file = () => process.env.NAMES_FILE || path.resolve('.data', 'names.json')

/** { email: name } for built-in people who changed theirs. Never blocks a sign-in. */
export async function builtInNames() {
  try {
    return (await readSetting('names', file())) || {}
  } catch (err) {
    log.error('names.read_failed', { reason: err.message })
    return {}
  }
}

export const saveBuiltInName = (email, name) =>
  changeSetting('names', file(), (names) => ({ ...names, [email]: name }), 'Saving a name needs the database, which is not connected yet.')
