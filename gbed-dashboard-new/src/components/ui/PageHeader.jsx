import BackButton from './BackButton'

// Page title like "Settings & masters": the last word is bold.
// `back`: where the back button goes if there is no earlier page (false hides it).
export default function PageHeader({ title, strong, subtitle, action, back = '/' }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-4 pb-5 pt-6 md:px-8">
      <div className="flex items-start gap-3">
        {back && <BackButton fallback={back} className="mt-1" />}
        <div>
        <h1 className="text-[1.75rem] tracking-tight">
          {title} {strong && <span className="font-extrabold">{strong}</span>}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </header>
  )
}
