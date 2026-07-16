const { ok } = require('../utils/response')
const enrollmentModel = require('../models/enrollment.model')
const statsModel = require('../models/stats.model')

const stats = async (ctx) => ok(ctx.res, { stats: await statsModel.studentStats(ctx.user.id) })
const enrolledCourses = async (ctx) => ok(ctx.res, { courses: await enrollmentModel.listForStudent(ctx.user.id) })

module.exports = { stats, enrolledCourses }