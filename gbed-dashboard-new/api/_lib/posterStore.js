// Posts written in AI Poster: drafts, those waiting for an admin, and published
// ones. Kept in Supabase (app_settings 'poster_posts') once connected,
// otherwise in .data/poster-posts.json (development only).
import path from 'node:path'
import { HttpError } from './http.js'
import { changeSetting, readSetting } from './settings.js'

const KEY = 'poster_posts'
const MAX_POSTS = 500
const file = () => process.env.POSTER_FILE || path.resolve('.data', 'poster-posts.json')

export const readPosts = async () => (await readSetting(KEY, file())) || []

/** Change the list. `change` returns the new list; it may run twice (see settings.js). */
export const writePosts = (change) =>
  changeSetting(KEY, file(), (list = []) => {
    const next = change(list)
    // Published posts are a record and don't count
    const open = (l) => l.filter((p) => p.status !== 'published').length
    if (open(next) > MAX_POSTS && open(next) > open(list)) throw new HttpError(409, 'Too many saved posts. Delete some old drafts first.')
    return next
  }, 'Saving posts needs the database, which is not connected yet.')
