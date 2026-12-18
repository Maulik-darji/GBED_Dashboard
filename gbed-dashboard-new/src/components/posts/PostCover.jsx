import { Award, Construction, Cpu, HardHat, HeartHandshake, Leaf, Megaphone, Users } from 'lucide-react'
import { themeById } from '../../data/planner'

const themeIcons = {
  safety: HardHat, progress: Construction, people: Users, csr: HeartHandshake,
  brand: Award, sustainability: Leaf, technology: Cpu,
}

// Picture area for a post. Posts don't store their image yet, so this shows the
// theme colour and icon instead (replace with the real image when it's stored).
export default function PostCover({ post, className = 'aspect-[4/3]', big = false }) {
  const theme = themeById[post.theme]
  const Icon = themeIcons[post.theme] || Megaphone
  const color = theme?.color || '#f58220'
  return (
    <div
      className={`relative flex items-end overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${color}, ${color}99 55%, ${color}55)` }}
    >
      <Icon size={big ? 120 : 64} strokeWidth={1.25} className="absolute -right-3 -top-3 text-white/25" />
      <p className={`relative p-4 font-extrabold leading-tight text-white drop-shadow ${big ? 'text-2xl' : 'line-clamp-3 text-base'}`}>{post.title}</p>
    </div>
  )
}
