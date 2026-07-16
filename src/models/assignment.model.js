const db = require('../config/db')
const { makeId } = require('../utils/id')

const mapAssignment = (row) => ({
  id: row.id,
  courseId: row.course_id,
  lessonId: row.lesson_id,
  title: row.title,
  description: row.description,
  dueAt: row.due_at,
  maxScore: Number(row.max_score || 0),
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  course: row.course_title ? { id: row.course_id, title: row.course_title } : null,
  submissions: Number(row.submissions || 0),
  total: Number(row.total_students || 0),
})

const listByCoach = async (coachId) => {
  const rows = await db.query(
    `SELECT a.*, c.title AS course_title,
            (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submissions,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = a.course_id AND e.status = 'active') AS total_students
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     WHERE c.coach_id = ?
     ORDER BY a.created_at DESC`,
    [coachId]
  )
  return rows.map(mapAssignment)
}

const findForCoach = async (assignmentId, coachId) => {
  const row = await db.first(
    `SELECT a.*, c.title AS course_title,
            (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submissions,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = a.course_id AND e.status = 'active') AS total_students
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     WHERE a.id = ? AND c.coach_id = ?`,
    [assignmentId, coachId]
  )
  return mapAssignment(row)
}

const create = async (coachId, body) => {
  const course = await db.first('SELECT id FROM courses WHERE id = ? AND coach_id = ?', [body.courseId, coachId])
  if (!course) return null

  const id = makeId('assignment')
  await db.query(
    `INSERT INTO assignments (id, course_id, lesson_id, title, description, due_at, max_score, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      body.courseId,
      body.lessonId || null,
      String(body.title || '').trim(),
      String(body.description || '').trim(),
      body.dueAt || body.dueDate || null,
      Number(body.maxScore || 100),
      body.status || 'published',
    ]
  )
  return findForCoach(id, coachId)
}

const update = async (assignmentId, coachId, body) => {
  const existing = await findForCoach(assignmentId, coachId)
  if (!existing) return null
  const courseId = body.courseId || existing.courseId
  const course = await db.first('SELECT id FROM courses WHERE id = ? AND coach_id = ?', [courseId, coachId])
  if (!course) return null

  await db.query(
    `UPDATE assignments
     SET course_id = ?, lesson_id = ?, title = ?, description = ?, due_at = ?, max_score = ?, status = ?
     WHERE id = ?`,
    [
      courseId,
      body.lessonId ?? existing.lessonId ?? null,
      String(body.title ?? existing.title).trim(),
      String(body.description ?? existing.description ?? '').trim(),
      body.dueAt || body.dueDate || existing.dueAt || null,
      Number(body.maxScore ?? existing.maxScore ?? 100),
      body.status || existing.status || 'published',
      assignmentId,
    ]
  )
  return findForCoach(assignmentId, coachId)
}

const remove = async (assignmentId, coachId) => {
  const existing = await findForCoach(assignmentId, coachId)
  if (!existing) return false
  await db.query('DELETE FROM assignments WHERE id = ?', [assignmentId])
  return true
}

const submissionsForCoach = async (coachId) =>
  db.query(
    `SELECT s.*, u.name AS student_name, u.email AS student_email, a.title AS assignment_title, c.title AS course_title
     FROM assignment_submissions s
     JOIN assignments a ON a.id = s.assignment_id
     JOIN courses c ON c.id = a.course_id
     JOIN users u ON u.id = s.student_id
     WHERE c.coach_id = ?
     ORDER BY s.submitted_at DESC`,
    [coachId]
  )

module.exports = { listByCoach, findForCoach, create, update, remove, submissionsForCoach }