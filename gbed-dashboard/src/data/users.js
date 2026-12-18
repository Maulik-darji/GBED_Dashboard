// The GBED team directory shown in the demo (names, roles, approvers, authors).
// Sign-in codes are NOT here: they live on the server, only as hashes, in the
// GBED_USERS environment variable (see .env.example). When the directory moves
// to Supabase, load this list from the API after sign-in instead.
export const users = [
  { id: 1, name: 'Shreyash Sir', email: 'admin@gmail.com', role: 'admin', department: 'Management' },
  { id: 2, name: 'GBED Team Member', email: 'team@patelinfra.com', role: 'team', department: 'GBED' },
  { id: 3, name: 'Priya Shah', email: 'priya.shah@patelinfra.com', role: 'team', department: 'Social media' },
  { id: 4, name: 'Rahul Mehta', email: 'rahul.mehta@patelinfra.com', role: 'team', department: 'Audit' },
  { id: 5, name: 'Neha Patel', email: 'neha.patel@patelinfra.com', role: 'team', department: 'Design' },
  { id: 6, name: 'Arjun Desai', email: 'arjun.desai@patelinfra.com', role: 'team', department: 'Site photography' },
  { id: 7, name: 'Kavya Joshi', email: 'kavya.joshi@patelinfra.com', role: 'team', department: 'Content' },
  { id: 8, name: 'Vikram Rao', email: 'vikram.rao@patelinfra.com', role: 'team', department: 'Audit' },
]
