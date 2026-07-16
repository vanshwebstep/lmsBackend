const http = require('http')
const { URL } = require('url')
const env = require('./config/env')
const db = require('./config/db')
const { sendJson, fail } = require('./utils/response')
const { registerRoutes } = require('./routes')

const routes = []

const route = (method, pattern, handlers) => {
  routes.push({
    method,
    pattern,
    handlers: Array.isArray(handlers) ? handlers : [handlers],
  })
}

const match = (actual, expected) => {
  const a = actual.split('/').filter(Boolean)
  const e = expected.split('/').filter(Boolean)
  if (a.length !== e.length) return null
  const params = {}
  for (let i = 0; i < e.length; i += 1) {
    if (e[i].startsWith(':')) {
      params[e[i].slice(1)] = decodeURIComponent(a[i])
    } else if (e[i] !== a[i]) {
      return null
    }
  }
  return params
}

const parseBody = async (req) =>
  new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 2_000_000) {
        reject(new Error('Payload too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      if (!body) return resolve({})
      try {
        resolve(JSON.parse(body))
      } catch {
        reject(new Error('Invalid JSON body'))
      }
    })
    req.on('error', reject)
  })

const getAllowedOrigin = (origin = '') => {
  if (!origin) return env.appUrl
  if (origin === env.appUrl) return origin

  try {
    const parsed = new URL(origin)
    const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)
    if (isLocalHost) return origin
  } catch {
    return env.appUrl
  }

  return env.appUrl
}

route('GET', '/api/health', async (ctx) => {
  await db.ping()
  return sendJson(ctx.res, 200, { success: true, status: 'ok', database: 'mysql', time: new Date().toISOString() })
})

registerRoutes(route)

const handle = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', getAllowedOrigin(req.headers.origin))
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const url = new URL(req.url, 'http://localhost')
  const found = routes.find((item) => item.method === req.method && match(url.pathname, item.pattern))
  if (!found) return fail(res, 404, `Route not found: ${req.method} ${url.pathname}`)

  let body
  try {
    body = await parseBody(req)
  } catch (error) {
    return fail(res, 400, error.message)
  }

  const ctx = {
    req,
    res,
    params: match(url.pathname, found.pattern),
    query: url.searchParams,
    body,
  }

  let index = -1
  const next = async () => {
    index += 1
    const handler = found.handlers[index]
    if (handler) return handler(ctx, next)
  }

  try {
    await next()
  } catch (error) {
    console.error(error)
    if (error.code === 'ER_ACCESS_DENIED_ERROR') return fail(res, 500, 'MySQL access denied. Check DB_USER and DB_PASSWORD in .env')
    if (error.code === 'ER_BAD_DB_ERROR') return fail(res, 500, 'MySQL database not found. Run database/schema.sql first')
    if (error.code === 'ECONNREFUSED') return fail(res, 500, 'MySQL is not running on the configured host/port')
    return fail(res, 500, 'Internal server error', process.env.NODE_ENV === 'production' ? undefined : error.message)
  }
}

const createServer = () => http.createServer(handle)

module.exports = { createServer }