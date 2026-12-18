// SAMPLE audit data for the Audit platform, only with demo data on
// (Settings → Demo data). With it off, the audit pages are empty until real
// audits are connected.
import { demoOnly } from '../config/demo'
import { addDays, todayISO } from '../utils/date'

const day = (offset) => addDays(todayISO(), offset)

// Findings = problems an audit found.
// [company, title, audit, severity, status, raised (days ago), due (days from now)]
const findingRows = [
  ['pil', 'Barricade gap at the ring road service lane', 'Site audit', 'Critical', 'open', 2, 1],
  ['pil', 'Crane operator licence copy missing', 'Plant audit', 'High', 'open', 5, 3],
  ['pil', 'Diesel register not signed for two days', 'Store audit', 'Medium', 'open', 3, 8],
  ['pil', 'First-aid box short of bandages at Site 3', 'Site audit', 'Medium', 'closed', 18, -10],
  ['pil', 'Labour camp drinking water not tested this month', 'HR audit', 'High', 'closed', 15, -8],
  ['pil', 'Old drawings still pinned in the site office', 'QA audit', 'Low', 'closed', 12, -6],
  ['pil', 'Visitor register missing exit times', 'Security audit', 'Low', 'closed', 9, -4],
  ['bridge', 'Harness lanyards due for inspection', 'Site audit', 'High', 'open', 4, 4],
  ['bridge', 'Bearing test report not filed', 'QA audit', 'Medium', 'closed', 14, -7],
  ['bridge', 'Night lighting weak on the approach road', 'Site audit', 'Low', 'closed', 10, -3],
]

export const findings = demoOnly(findingRows.map(([company, title, audit, severity, status, raised, due], i) => ({
  id: `${company}-f${i}`, company, title, audit, severity, status, raised: day(-raised), due: day(due),
})))

// Checks that passed with no problem: [company, title, audit, days ago]
const checkRows = [
  ['pil', 'PPE stock at the main gate', 'Site audit', 1],
  ['pil', 'Fire extinguisher dates — site office', 'Site audit', 3],
  ['pil', 'Wage register — November', 'Finance audit', 5],
  ['pil', 'Excavator daily checklists', 'Plant audit', 6],
  ['pil', 'Cube test schedule', 'QA audit', 8],
  ['pil', 'Waste segregation at Site 3', 'Site audit', 11],
  ['pil', 'Vendor payment approvals', 'Finance audit', 13],
  ['pil', 'Toolbox talk records', 'Site audit', 16],
  ['bridge', 'Scaffolding tags on pier 4', 'Site audit', 2],
  ['bridge', 'Lifting gear certificates', 'Plant audit', 7],
  ['bridge', 'Medical check-up records', 'HR audit', 12],
]

export const passedChecks = demoOnly(checkRows.map(([company, title, audit, ago], i) => ({
  id: `${company}-p${i}`, company, title, audit, checked: day(-ago),
})))
