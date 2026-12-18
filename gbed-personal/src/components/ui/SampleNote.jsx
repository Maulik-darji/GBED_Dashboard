import { Info } from 'lucide-react'

// Banner that makes it clear a page is showing sample data, not live AI output.
export default function SampleNote({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-ui border border-info/30 bg-info/10 px-3 py-2 text-xs text-info">
      <Info size={14} className="mt-px shrink-0" />
      <span>{children}</span>
    </div>
  )
}
