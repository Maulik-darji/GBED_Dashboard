import logo from '../../assets/patel-logo-dark.png'

// The AI's picture in the chat: the "P" of the Patel logo, then "AI"
export default function PatelAiMark() {
  return (
    <span role="img" aria-label="Patel AI" title="Patel AI" className="flex h-9 w-9 shrink-0 items-center justify-center gap-[2px] rounded-full border border-line bg-card">
      {/* Only the first letter of the 403 × 87 logo shows */}
      <span className="h-[13px] w-[12px] bg-no-repeat" style={{ backgroundImage: `url(${logo})`, backgroundSize: '64px auto', backgroundPosition: '-0.5px -0.5px' }} />
      <span className="text-[11px] font-extrabold leading-none text-brand">AI</span>
    </span>
  )
}
