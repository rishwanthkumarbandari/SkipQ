const express = require('express')
const http = require('http')
const cors = require('cors')
const { Server } = require('socket.io')

const app = express()
app.set('trust proxy', 1)

const allowed = (process.env.CLIENT_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean)
const origin = allowed.length ? allowed : true

app.use(cors({ origin }))
app.use(express.json())

// Simple brute-force protection for login and register
const hits = new Map()
function limit(max, windowMs) {
  return (req, res, next) => {
    const now = Date.now()
    const rec = hits.get(req.ip)
    if (!rec || now > rec.reset) {
      hits.set(req.ip, { n: 1, reset: now + windowMs })
      return next()
    }
    if (++rec.n > max) {
      return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' })
    }
    next()
  }
}
app.use('/api/login', limit(30, 15 * 60 * 1000))
app.use('/api/register', limit(30, 15 * 60 * 1000))

app.get('/', (req, res) => res.send('SkipQ API is running. Try /api/health'))
app.get('/api/health', (req, res) => res.json({ status: 'SkipQ server running' }))
app.use('/api', require('./auth').router)
app.use('/api', require('./queue'))

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on the server.' })
})

const server = http.createServer(app)
const io = new Server(server, { cors: { origin } })
app.set('io', io)

const PORT = process.env.PORT || 4000
server.listen(PORT, () => console.log(`SkipQ server on http://localhost:${PORT}`))