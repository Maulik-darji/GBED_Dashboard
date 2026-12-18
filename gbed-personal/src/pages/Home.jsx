import { usePlatformStore } from '../store/platformStore'
import AuditHome from './AuditHome'
import SocialDashboard from './SocialDashboard'

// Dashboard: the social media dashboard, or the audit overview when "Audit" is picked in the sidebar
export default function Home() {
  const platform = usePlatformStore((s) => s.platform)
  return platform === 'audit' ? <AuditHome /> : <SocialDashboard />
}
