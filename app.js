'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const stateDir = path.join(__dirname, 'probe-state')
fs.mkdirSync(stateDir, { recursive: true, mode: 0o700 })
const sessionFile = path.join(stateDir, 'synthetic-session.txt')
try { fs.writeFileSync(sessionFile, crypto.randomUUID(), { flag: 'wx', mode: 0o600 }) }
catch (err) { if (err.code !== 'EEXIST') throw err }
const session = fs.readFileSync(sessionFile, 'utf8').trim()
const epoch = crypto.randomUUID()
const startedAt = new Date().toISOString()
const telemetry = path.join(stateDir, 'latest.json')
let ticks = 0
let requests = 0
function record() {
  const temp = path.join(stateDir, 'latest-' + epoch + '.tmp')
  fs.writeFileSync(temp, JSON.stringify({ epoch, startedAt, checkedAt: new Date().toISOString(), ticks, requests, runtime: process.versions.node, syntheticSession: session }, null, 2) + '\n', { mode: 0o600 })
  fs.renameSync(temp, telemetry)
}
record()
const timer = setInterval(() => {
  ticks++
  record()
  if (ticks === 12) clearInterval(timer)
}, 60000)
timer.unref()
http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname
  if (req.method !== 'GET' || !['/', '/healthz'].includes(pathname)) {
    res.writeHead(404, { 'cache-control': 'no-store' })
    return res.end('Not found')
  }
  requests++
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
  res.end(JSON.stringify({ test: 'gabby-cpanel-worker-probe', ready: true, epoch, startedAt, ticks, requests, runtime: process.versions.node }))
}).listen(Number(process.env.PORT) || 38482, '127.0.0.1')
