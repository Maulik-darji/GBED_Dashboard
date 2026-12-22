// Our own icon for "the AI writes it": lines of text and a bolt. Takes the
// colour of the text next to it.
export default function GenerateIcon({ size = 15, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 6h8M3 12h5M3 18h7" strokeWidth="2.2" />
      <path d="M18.6 2.6 11.4 13h4.4l-1.6 8.4 7.4-10.8H17z" fill="currentColor" strokeWidth="1" />
    </svg>
  )
}
