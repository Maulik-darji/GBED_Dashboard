import { useEffect, useState } from 'react'

/** "14:05" for 845 seconds, "0:40" for 40. */
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/**
 * A live countdown for "too many attempts": start(seconds) and read `left`,
 * which ticks down every second and is 0 when they may try again.
 * Counts from a fixed end time, so a background tab doesn't drift.
 */
export default function useCountdown() {
  const [until, setUntil] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!until) return undefined
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= until) setUntil(0)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [until])

  const left = until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0
  // start(0) stops it
  const start = (seconds) => {
    setNow(Date.now())
    setUntil(seconds > 0 ? Date.now() + seconds * 1000 : 0)
  }
  return { left, start }
}
