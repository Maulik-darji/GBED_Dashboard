import { useCallback, useState } from 'react'

// Like useState, but the value survives a page refresh (tabs, filters, search
// text, half-written posts…). Kept in sessionStorage: per browser tab, gone
// when the tab is closed, and cleared on sign-out (clearPageState), so the
// next person on the same computer starts fresh.
//
//   const [tab, setTab] = usePageState('settings.tab', 'roles', (v) => tabs.some((t) => t.id === v))
//
// `valid` (optional) rejects saved values that no longer make sense, e.g. a
// tab that was removed; the initial value is used instead.
const PREFIX = 'gbed-personal-state:'

function read(key, initial, valid) {
  try {
    const raw = sessionStorage.getItem(PREFIX + key)
    if (raw === null) return initial
    const value = JSON.parse(raw)
    return !valid || valid(value) ? value : initial
  } catch {
    return initial
  }
}

export default function usePageState(key, initial, valid) {
  const [value, setValue] = useState(() => read(key, typeof initial === 'function' ? initial() : initial, valid))
  const set = useCallback(
    (next) => {
      setValue((prev) => {
        const v = typeof next === 'function' ? next(prev) : next
        try {
          sessionStorage.setItem(PREFIX + key, JSON.stringify(v))
        } catch {
          // storage full or blocked: still works, just not after a refresh
        }
        return v
      })
    },
    [key],
  )
  return [value, set]
}

/** Call when someone is signed in: what another person left behind in this tab is forgotten. */
export function keepStateFor(email) {
  try {
    const before = sessionStorage.getItem(`${PREFIX}owner`)
    if (before && before !== email) clearPageState()
    sessionStorage.setItem(`${PREFIX}owner`, email)
  } catch {
    // storage blocked: nothing is saved either
  }
}

/** Forget every saved page state (on sign-out). */
export function clearPageState() {
  try {
    Object.keys(sessionStorage).filter((k) => k.startsWith(PREFIX) || k.startsWith('gbed-personal-scroll:')).forEach((k) => sessionStorage.removeItem(k))
  } catch {
    // nothing to clear
  }
}
