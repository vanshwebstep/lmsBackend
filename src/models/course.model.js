const db = require('../config/db')
const { makeId } = require('../utils/id')

const toArray = (value) => {
  if (Array.isArray(value)) return value.filter(Boolean)
  return String(value || '')
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const mapCourse = async (row) => {
  if (!row) return null
  const [requirements, outcomes] = await Promise.all([
    db.query('SELECT requirement_text FROM course_requirements WHERE course_id = ? ORDER BY sort_order, id', [row.id]),
    db.query('SELECT outcome_text FROM course_outcomes WHERE course_id = ? ORDER BY sort_order, id', [row.id]),
  ])
  return {
    id: row.id,
    coachId: row.coach_id,
    title: row.title,
    slug: row.slug,
    category: row.category,
    difficulty: row.difficulty,
    language: row.language,
    description: row.description,
    requirements: requirements.map((item) => item.requirement_text),
    outcomes: outcomes.map((item) => item.outcome_text),
    price: Number(row.price || 0),
    currency: row.currency,
    status: row.status,
    thumbnailUrl: row.thumbnail_url || '',
    promoVideo: row.promo_video || '',
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    students: Number(row.students || 0),
    revenue: Number(row.revenue || 0),
    coach: row.coach_id
      ? {
          id: row.coach_id,
          name: row.coach_name,
          email: row.coach_email,
          role: 'coach',
          title: row.coach_title,
        }
      : null,
    isEnrolled: Boolean(row.enrollment_id),
    enrollment: row.enrollment_id
      ? {
          id: row.enrollment_id,
          progress: Number(row.enrollment_progress || 0),
          status: row.enrollment_status,
          enrolledAt: row.enrolled_at,
        }
      : null,
  }
}

const baseSelect = `
  SELECT c.*,
         u.name AS coach_name, u.email AS coach_email, u.title AS coach_title,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') AS students,
         (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.course_id = c.id AND p.status = 'success') AS revenue
  FROM courses c
  LEFT JOIN users u ON u.id = c.coach_id
`

const mapCourses = async (rows) => Promise.all(rows.map(mapCourse))

const attachStudentEnrollment = async (courses, studentId) => {
  if (!studentId || courses.length === 0) return courses
  const placeholders = courses.map(() => '?').join(', ')
  const rows = await db.query(
    `SELECT id, course_id, progress, status, enrolled_at
     FROM enrollments
     WHERE student_id = ? AND status = 'active' AND course_id IN (${placeholders})`,
    [studentId, ...courses.map((course) => course.id)]
  )
  const byCourse = new Map(rows.map((row) => [row.course_id, row]))
  return courses.map((course) => {
    const enrollment = byCourse.get(course.id)
    if (!enrollment) return { ...course, isEnrolled: false, enrollment: null }
    return {
      ...course,
      isEnrolled: true,
      enrollment: {
        id: enrollment.id,
        progress: Number(enrollment.progress || 0),
        status: enrollment.status,
        enrolledAt: enrollment.enrolled_at,
      },
    }
  })
}

const findById = async (id) => mapCourse(await db.first(`${baseSelect} WHERE c.id = ?`, [id]))

const listAll = async () => mapCourses(await db.query(`${baseSelect} ORDER BY c.created_at DESC`))

const listByCoach = async (coachId) =>
  mapCourses(await db.query(`${baseSelect} WHERE c.coach_id = ? ORDER BY c.created_at DESC`, [coachId]))

const listPublished = async (q = '', studentId = null) => {
  const like = `%${q}%`
  const rows = q
    ? await db.query(
        `${baseSelect} WHERE c.status = 'published' AND (c.title LIKE ? OR c.category LIKE ? OR c.description LIKE ?) ORDER BY c.created_at DESC`,
        [like, like, like]
      )
    : await db.query(`${baseSelect} WHERE c.status = 'published' ORDER BY c.created_at DESC`)
  const courses = await mapCourses(rows)
  return attachStudentEnrollment(courses, studentId)
}
const normalizeInput = (body, existing = {}) => ({
  title: String(body.title ?? existing.title ?? '').trim(),
  category: String(body.category ?? existing.category ?? '').trim(),
  difficulty: String(body.difficulty ?? existing.difficulty ?? 'Beginner').trim(),
  language: String(body.language ?? existing.language ?? 'Hinglish').trim(),
  description: String(body.description ?? existing.description ?? '').trim(),
  requirements: toArray(body.requirements ?? existing.requirements),
  outcomes: toArray(body.outcomes ?? existing.outcomes),
  price: Number(body.price ?? existing.price ?? 999),
  currency: String(body.currency ?? existing.currency ?? 'INR').trim(),
  status: body.status || existing.status || 'draft',
  thumbnailUrl: body.thumbnailUrl ?? existing.thumbnailUrl ?? '',
  promoVideo: body.promoVideo ?? existing.promoVideo ?? '',
})

const saveRequirements = async (connection, courseId, requirements, outcomes) => {
  await connection.execute('DELETE FROM course_requirements WHERE course_id = ?', [courseId])
  await connection.execute('DELETE FROM course_outcomes WHERE course_id = ?', [courseId])
  for (const [index, text] of requirements.entries()) {
    await connection.execute(
      'INSERT INTO course_requirements (course_id, sort_order, requirement_text) VALUES (?, ?, ?)',
      [courseId, index + 1, text]
    )
  }
  for (const [index, text] of outcomes.entries()) {
    await connection.execute(
      'INSERT INTO course_outcomes (course_id, sort_order, outcome_text) VALUES (?, ?, ?)',
      [courseId, index + 1, text]
    )
  }
}

const create = async (coachId, body) => {
  const input = normalizeInput(body)
  const courseId = makeId('course')
  const slug = `${slugify(input.title)}-${Date.now()}`
  await db.withTransaction(async (connection) => {
    await connection.execute(
      `INSERT INTO courses
       (id, coach_id, title, slug, category, difficulty, language, description, price, currency, status, thumbnail_url, promo_video, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        courseId,
        coachId,
        input.title,
        slug,
        input.category,
        input.difficulty,
        input.language,
        input.description,
        input.price,
        input.currency,
        input.status,
        input.thumbnailUrl,
        input.promoVideo,
        input.status === 'published' ? new Date() : null,
      ]
    )
    await saveRequirements(connection, courseId, input.requirements, input.outcomes)
  })
  return findById(courseId)
}

const update = async (courseId, body) => {
  const existing = await findById(courseId)
  if (!existing) return null
  const input = normalizeInput(body, existing)
  await db.withTransaction(async (connection) => {
    await connection.execute(
      `UPDATE courses
       SET title = ?, category = ?, difficulty = ?, language = ?, description = ?, price = ?,
           currency = ?, status = ?, thumbnail_url = ?, promo_video = ?,
           published_at = CASE WHEN ? = 'published' AND published_at IS NULL THEN NOW() ELSE published_at END
       WHERE id = ?`,
      [
        input.title,
        input.category,
        input.difficulty,
        input.language,
        input.description,
        input.price,
        input.currency,
        input.status,
        input.thumbnailUrl,
        input.promoVideo,
        input.status,
        courseId,
      ]
    )
    await saveRequirements(connection, courseId, input.requirements, input.outcomes)
  })
  return findById(courseId)
}

module.exports = { toArray, findById, listAll, listByCoach, listPublished, create, update }