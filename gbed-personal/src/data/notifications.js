// SAMPLE notifications for the sidebar bell, only with demo data on.
// Real ones (approval requests, decisions, reminders) come from useApprovals.js.
import { demoOnly } from '../config/demo'

export const notifications = demoOnly([
  { title: 'Ring road flyover post went out on 3 platforms', time: '1 h ago', unread: true },
  { title: '4 new site photos are waiting in Media Collector', time: 'Today, 10:15 AM', unread: true },
  { title: 'Monthly summary for November is ready', time: 'Mon', unread: false },
])
