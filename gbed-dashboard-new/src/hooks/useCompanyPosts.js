import { useMemo } from 'react'
import { companyOf } from '../config/companies'
import { uploadCycle } from '../data/planner'
import { applyChanges, useApprovalStore } from '../store/approvalStore'
import { useCompanyStore } from '../store/companyStore'
import { usePlannerStore } from '../store/plannerStore'

// Every post of every group company: the demo schedule, AI-planned posts, and
// any approve / reject / send-for-approval decisions taken in the dashboard.
export function useAllPosts() {
  const added = usePlannerStore((s) => s.added)
  const changes = useApprovalStore((s) => s.changes)
  const schedules = useApprovalStore((s) => s.schedules)
  return useMemo(
    () => applyChanges([...uploadCycle, ...added], changes, schedules).map((p) => ({ ...p, company: companyOf(p) })),
    [added, changes, schedules],
  )
}

// Posts of the company picked in the sidebar
export default function useCompanyPosts() {
  const company = useCompanyStore((s) => s.company)
  const all = useAllPosts()
  return useMemo(() => all.filter((p) => p.company === company), [all, company])
}
