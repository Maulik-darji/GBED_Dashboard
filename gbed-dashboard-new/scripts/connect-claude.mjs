#!/usr/bin/env node
// Connects Claude Code on this computer to the dashboard running here
// (npm run dev), for testing the plugin:  npm run connect-claude
// Makes PLUGIN_KEY in .env.local when there is none yet. Never prints the key.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = '.env.local'
const NAME = 'gbed-dashboard'
const url = process.argv[2] || 'http://localhost:5173/api/plugin'

const text = readFileSync(FILE, 'utf8')
let key = text.match(/^PLUGIN_KEY=(\S+)\s*$/m)?.[1]
if (!key) {
  key = randomBytes(32).toString('base64url')
  const line = `PLUGIN_KEY=${key}`
  writeFileSync(FILE, /^PLUGIN_KEY=/m.test(text) ? text.replace(/^PLUGIN_KEY=.*$/m, line) : `${text.replace(/\n*$/, '\n')}\n# Claude / ChatGPT plugin (api/plugin.js)\n${line}\n`)
  console.log('Made a new plugin key in .env.local.')
}
try {
  try { execFileSync('claude', ['mcp', 'remove', '--scope', 'user', NAME], { stdio: 'ignore' }) } catch { /* was not connected yet */ }
  execFileSync('claude', ['mcp', 'add', '--scope', 'user', '--transport', 'http', NAME, url, '--header', `Authorization: Bearer ${key}`], { stdio: 'ignore' })
} catch {
  // Not err.message: it would show the key
  console.error('Could not add the plugin. Is Claude Code installed? Check with: claude --version')
  process.exit(1)
}
console.log(`Done. Claude is connected to ${url}\nStart a new Claude session and ask: "Show the recent posts in our dashboard."`)
