const env = require('./config/env')
const db = require('./config/db')
const { createServer } = require('./app')

const server = createServer()

server.listen(env.port, async () => {
  try {
    await db.ping()
    console.log(`LMS backend running at http://localhost:${env.port}/api`)
    console.log(`MySQL connected: ${env.db.database}@${env.db.host}:${env.db.port}`)
  } catch (error) {
    console.error('Backend started but MySQL connection failed:')
    console.error(error.message)
  }
})