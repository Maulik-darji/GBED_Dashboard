// Published posts someone took off the Content calendar, e.g. because they were
// deleted on LinkedIn. LinkedIn doesn't tell us about that, so a person does.
// An id is a whole post, or "<id>#linkedin" when only that platform's copy is gone.
// Only the ids are kept here and the post's own record stays as it was, so it
// still can't be sent a second time.
// Supabase table app_settings (key 'removed_posts'), or .data/removed-posts.json (development).
// Keep this file the same in gbed-dashboard and gbed-personal.
import path from 'node:path'
import { changeSetting, readSetting } from './settings.js'

const KEY = 'removed_posts'
const file = () => process.env.REMOVED_FILE || path.resolve('.data', 'removed-posts.json')

/** [{ id, by, at }] */
export const readRemoved = async () => (await readSetting(KEY, file())) || []

export const addRemoved = (id, by) =>
  changeSetting(KEY, file(), (list = []) => (list.some((r) => r.id === id) ? list : [...list, { id, by, at: new Date().toISOString() }]),
    'Removing a post needs the database, which is not connected yet.')
