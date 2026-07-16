const env = require('../config/env')

const sendMail = async ({ to, subject, text }) => {
  if (!env.smtp.user || !env.smtp.pass) {
    console.log(`[mail:dev] to=${to} subject="${subject}" ${text}`)
    return { sent: false, reason: 'SMTP credentials missing; email printed in backend terminal.' }
  }

  console.log(`[mail:configured] ${env.smtp.host}:${env.smtp.port} to=${to} subject="${subject}"`)
  return {
    sent: false,
    reason: 'SMTP config found. Add nodemailer provider here when real emails are required.',
  }
}

module.exports = { sendMail }