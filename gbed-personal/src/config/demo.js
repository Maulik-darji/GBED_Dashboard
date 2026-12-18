// Demo data switch for this personal copy (Settings → Demo data).
//
// OFF (the default): every page shows only real data: posts made in Auto-post,
// files you upload, AI results. Empty pages mean nothing real exists yet.
// ON: a small set of sample posts, numbers, drafts, media, audits and research
// is added so the pages can be tried out.
//
// The choice is saved in this browser. Changing it reloads the page, because the
// data files read it once when the app starts.

const KEY = 'gbed-personal-demo-data'

function read() {
  try {
    return globalThis.localStorage?.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

/** True when sample data should be shown. */
export const DEMO = read()

/** `data` when demo data is on, otherwise `empty`. */
export const demoOnly = (data, empty = []) => (DEMO ? data : empty)

/** Turn demo data on or off and reload so every page picks it up. */
export function setDemoData(on) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
  window.location.reload()
}
