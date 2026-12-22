import patelLogo from '../../assets/patel-logo-dark.png'
import { companyById } from '../../config/companies'

// Companies whose pages carry a logo we have; the others show their initials
const logos = { [companyById.group.brand]: patelLogo, [companyById.pil.brand]: patelLogo }

// The round profile picture of a company's page, by its everyday name
export default function CompanyAvatar({ name, className = 'h-9 w-9 text-xs' }) {
  if (logos[name]) {
    return (
      <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full border border-[#dbdbdb] bg-white ${className}`}>
        <img src={logos[name]} alt="" className="w-[82%]" />
      </span>
    )
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-white ${className}`}>{initials}</span>
}
