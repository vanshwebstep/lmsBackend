const db = require('../config/db')
const { ROLES } = require('../constants')
const { ok, fail } = require('../utils/response')
const userModel = require('../models/user.model')
const courseModel = require('../models/course.model')
const paymentModel = require('../models/payment.model')
const statsModel = require('../models/stats.model')

const stats = async (ctx) => ok(ctx.res, { stats: await statsModel.adminStats() })
const coaches = async (ctx) => ok(ctx.res, { coaches: await userModel.listByRole(ROLES.COACH) })

const students = async (ctx) => {
  const list = await userModel.listByRole(ROLES.STUDENT)
  return ok(ctx.res, { students: list })
}

const courses = async (ctx) => ok(ctx.res, { courses: await courseModel.listAll() })
const payments = async (ctx) => ok(ctx.res, { payments: await paymentModel.listPayments() })

const reports = async (ctx) => {
  const courseSales = await db.query(
    `SELECT c.id, c.title, COUNT(e.id) AS sales, COALESCE(SUM(p.amount), 0) AS revenue
     FROM courses c
     LEFT JOIN enrollments e ON e.course_id = c.id
     LEFT JOIN payments p ON p.id = e.payment_id AND p.status = 'success'
     GROUP BY c.id, c.title
     ORDER BY revenue DESC`
  )
  return ok(ctx.res, {
    reports: {
      revenue: await statsModel.totalRevenue(),
      courseSales,
    },
  })
}

const getSettings = async (ctx) => {
  const rows = await db.query('SELECT setting_key, setting_value FROM platform_settings')
  const settings = {}
  for (const row of rows) {
    try {
      settings[row.setting_key] = JSON.parse(row.setting_value)
    } catch {
      settings[row.setting_key] = row.setting_value
    }
  }
  return ok(ctx.res, { settings })
}

const updateSettings = async (ctx) => {
  for (const [key, value] of Object.entries(ctx.body || {})) {
    await db.query(
      `INSERT INTO platform_settings (setting_key, setting_value)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      [key, JSON.stringify(value)]
    )
  }
  return getSettings(ctx)
}

const blockUser = async (ctx) => updateUserStatus(ctx, 'blocked')
const unblockUser = async (ctx) => updateUserStatus(ctx, 'active')

const updateUserStatus = async (ctx, status) => {
  if (!ctx.body.userId) return fail(ctx.res, 400, 'User ID is required')
  const user = await userModel.setStatus(ctx.body.userId, status)
  if (!user) return fail(ctx.res, 404, 'User not found')
  return ok(ctx.res, { user: userModel.toPublicUser(user) })
}

const subscriptions = async (ctx) => ok(ctx.res, { success: true, message: 'Subscriptions API placeholder is ready', items: [] })

module.exports = {
  stats,
  coaches,
  students,
  courses,
  payments,
  reports,
  getSettings,
  updateSettings,
  blockUser,
  unblockUser,
  subscriptions,
}