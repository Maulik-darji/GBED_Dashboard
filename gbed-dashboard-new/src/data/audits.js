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
  ['group', 'Group policy manual not updated at two offices', 'Document audit', 'Medium', 'open', 6, 5],
  ['group', 'Annual risk review minutes not signed', 'Finance audit', 'Low', 'closed', 16, -5],
  ['steeltech', 'Welder qualification card expired', 'QA audit', 'High', 'open', 3, 2],
  ['steeltech', 'Gas cylinders stored without chains', 'Site audit', 'Critical', 'open', 1, 1],
  ['steeltech', 'Paint thickness log incomplete', 'QA audit', 'Low', 'closed', 13, -6],
  ['concretech', 'Curing tank temperature not recorded', 'QA audit', 'Medium', 'open', 4, 6],
  ['concretech', 'Forklift horn not working', 'Plant audit', 'High', 'closed', 11, -5],
  ['concretech', 'Aggregate bins not labelled', 'Store audit', 'Low', 'open', 7, 9],
  ['greentech', 'Solar inverter service overdue', 'Plant audit', 'Medium', 'open', 8, 4],
  ['greentech', 'Nursery chemical store left unlocked', 'Site audit', 'High', 'closed', 10, -3],
  ['roadshield', 'Reflective sheeting batch without test report', 'QA audit', 'High', 'open', 2, 3],
  ['roadshield', 'Lane closure permit copy missing on site', 'Site audit', 'Critical', 'closed', 9, -6],
  ['roadshield', 'Cones short at the night work zone', 'Site audit', 'Medium', 'open', 5, 7],
  ['solucio', 'Laptop asset register not updated', 'IT audit', 'Low', 'open', 6, 10],
  ['patcon', 'Trench left without edge protection', 'Site audit', 'Critical', 'open', 1, 1],
  ['patcon', 'Paver maintenance log missing two entries', 'Plant audit', 'Medium', 'closed', 12, -4],
  ['organix', 'Cold room temperature chart not signed', 'QA audit', 'High', 'open', 2, 2],
  ['organix', 'Packing area hand-wash stock low', 'Site audit', 'Low', 'closed', 8, -2],
  ['foundation', 'Volunteer consent forms not filed', 'Document audit', 'Medium', 'open', 5, 6],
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
  ['group', 'Board meeting records', 'Document audit', 4],
  ['group', 'Group insurance policies', 'Finance audit', 9],
  ['group', 'Shared vendor list', 'Finance audit', 15],
  ['steeltech', 'Overhead crane load test', 'Plant audit', 2],
  ['steeltech', 'Raw steel test certificates', 'QA audit', 6],
  ['steeltech', 'Shop floor fire exits', 'Site audit', 10],
  ['steeltech', 'Grinding machine guards', 'Plant audit', 14],
  ['concretech', 'Batching plant calibration', 'Plant audit', 3],
  ['concretech', 'Cube strength reports', 'QA audit', 5],
  ['concretech', 'Yard PPE check', 'Site audit', 9],
  ['concretech', 'Cement stock register', 'Store audit', 13],
  ['greentech', 'Water quality report', 'QA audit', 4],
  ['greentech', 'Plant nursery stock', 'Store audit', 11],
  ['roadshield', 'Barrier anchor torque test', 'QA audit', 1],
  ['roadshield', 'Sign retro-reflectivity test', 'QA audit', 7],
  ['roadshield', 'Vehicle fitness papers', 'Plant audit', 12],
  ['solucio', 'Software licence list', 'IT audit', 3],
  ['solucio', 'Data backup test', 'IT audit', 8],
  ['solucio', 'Client contract files', 'Finance audit', 14],
  ['patcon', 'Roller daily checklists', 'Plant audit', 2],
  ['patcon', 'Labour insurance papers', 'HR audit', 10],
  ['organix', 'Food licence display', 'QA audit', 5],
  ['organix', 'Pest control record', 'Site audit', 9],
  ['organix', 'Batch label check', 'QA audit', 13],
  ['foundation', 'Donation receipts', 'Finance audit', 3],
  ['foundation', 'Camp medical waste record', 'Site audit', 8],
]

export const passedChecks = demoOnly(checkRows.map(([company, title, audit, ago], i) => ({
  id: `${company}-p${i}`, company, title, audit, checked: day(-ago),
})))
