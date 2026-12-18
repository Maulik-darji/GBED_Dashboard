// 1234567 -> "1.2 MB", 500000000 -> "500 MB"
const fixed = (v) => (v >= 100 ? v.toFixed(0) : v.toFixed(1))
export const formatBytes = (n) =>
  n >= 1e9 ? `${fixed(n / 1e9)} GB` : n >= 1e6 ? `${fixed(n / 1e6)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`
