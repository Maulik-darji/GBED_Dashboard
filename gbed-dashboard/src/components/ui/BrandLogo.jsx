import facebook from '../../assets/brands/facebook.svg'
import instagram from '../../assets/brands/instagram.svg'
import linkedin from '../../assets/brands/linkedin.svg'
import youtube from '../../assets/brands/youtube.svg'

// Official full-colour platform logos (vector, sharp at any size).
// Sources, both CC0 / free to use:
//   Facebook, LinkedIn, YouTube: gilbarbara/logos (https://github.com/gilbarbara/logos)
//   Instagram: svgl (https://svgl.app), the gradient app icon
//   X: Simple Icons v16.40 (https://simpleicons.org), drawn in the text colour so it
//      is black on the light theme and white on the dark theme, as X's guidelines allow.
// LinkedIn's file has a white backing added so the "in" shows on dark backgrounds.
// The logos are trademarks of their owners; use them only to point to those platforms.

const files = { facebook, instagram, linkedin, youtube }
const X_PATH = 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z'

export default function BrandLogo({ id, size = 16, className = '', title }) {
  if (id === 'x') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={title || 'X'} className={`shrink-0 text-text ${className}`}>
        <path d={X_PATH} fill="currentColor" />
      </svg>
    )
  }
  if (!files[id]) return null
  return (
    <img
      src={files[id]}
      alt={title || id}
      width={size}
      height={size}
      draggable={false}
      className={`shrink-0 object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  )
}
