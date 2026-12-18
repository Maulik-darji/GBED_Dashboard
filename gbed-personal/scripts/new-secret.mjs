#!/usr/bin/env node
// Prints a strong random value for SESSION_SECRET.
import { randomBytes } from 'node:crypto'
console.log(randomBytes(48).toString('base64url'))
