const env = require('../config/env')
const db = require('../config/db')
const { makeId } = require('../utils/id')
const { parseJson } = require('./learning.model')
const { saveUploadedFile, typeFromMime } = require('../utils/upload')

const mapMaterial = (row) => ({
  id: row.id,
  ownerId: row.owner_id,
  type: row.file_type,
  name: row.original_name,
  url: row.file_url,
  mimeType: row.mime_type || '',
  sizeBytes: Number(row.size_bytes || 0),
  createdAt: row.created_at,
})

const listMaterials = async (ownerId) => {
  const rows = await db.query('SELECT * FROM uploads WHERE owner_id = ? ORDER BY created_at DESC', [ownerId])
  return rows.map(mapMaterial)
}

const createMaterial = async (ownerId, body, fileType = 'document') => {
  const uploaded = body.files?.[0] ? saveUploadedFile(body.files[0]) : null
  const inferredType = uploaded ? uploaded.type : fileType || typeFromMime(body.mimeType || '')
  const id = makeId('upload')
  await db.query(
    `INSERT INTO uploads (id, owner_id, file_type, original_name, file_url, mime_type, size_bytes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      ownerId,
      inferredType,
      uploaded?.originalName || String(body.name || body.originalName || body.fileName || 'Material').trim(),
      uploaded ? `${env.publicUrl}${uploaded.url}` : body.url || body.fileUrl || body.contentUrl || '',
      uploaded?.mimeType || body.mimeType || null,
      uploaded?.sizeBytes || body.sizeBytes || body.size || null,
    ]
  )
  return mapMaterial(await db.first('SELECT * FROM uploads WHERE id = ?', [id]))
}

const removeMaterial = async (ownerId, id) => {
  const existing = await db.first('SELECT id FROM uploads WHERE id = ? AND owner_id = ?', [id, ownerId])
  if (!existing) return false
  await db.query('DELETE FROM uploads WHERE id = ?', [id])
  return true
}

const settingsKey = (coachId) => `pricing_plans:${coachId}`

const listPricingPlans = async (coachId) => {
  const row = await db.first('SELECT setting_value FROM platform_settings WHERE setting_key = ?', [settingsKey(coachId)])
  return parseJson(row?.setting_value, [])
}

const savePricingPlans = async (coachId, plans) => {
  await db.query(
    `INSERT INTO platform_settings (setting_key, setting_value)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [settingsKey(coachId), JSON.stringify(plans)]
  )
  return plans
}

const createPricingPlan = async (coachId, body) => {
  if (body.courseId) {
    const course = await db.first('SELECT id FROM courses WHERE id = ? AND coach_id = ?', [body.courseId, coachId])
    if (!course) return null
  }
  const plans = await listPricingPlans(coachId)
  const plan = {
    id: makeId('plan'),
    courseId: body.courseId || null,
    courseTitle: body.courseTitle || body.course || '',
    name: String(body.name || '').trim(),
    price: Number(body.price || 0),
    duration: Number(body.duration || body.durationDays || 30),
    features: Array.isArray(body.features) ? body.features : String(body.features || '').split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean),
    popular: Boolean(body.popular),
    status: body.status || 'active',
    createdAt: new Date().toISOString(),
  }
  plans.unshift(plan)
  await savePricingPlans(coachId, plans)
  return plan
}

const updatePricingPlan = async (coachId, id, body) => {
  const plans = await listPricingPlans(coachId)
  let updated = null
  const next = plans.map((plan) => {
    if (String(plan.id) !== String(id)) return plan
    updated = {
      ...plan,
      ...body,
      price: body.price !== undefined ? Number(body.price) : plan.price,
      duration: body.duration !== undefined || body.durationDays !== undefined ? Number(body.duration || body.durationDays) : plan.duration,
      features: Array.isArray(body.features)
        ? body.features
        : body.features !== undefined
          ? String(body.features).split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean)
          : plan.features,
      updatedAt: new Date().toISOString(),
    }
    return updated
  })
  if (!updated) return null
  await savePricingPlans(coachId, next)
  return updated
}

const removePricingPlan = async (coachId, id) => {
  const plans = await listPricingPlans(coachId)
  const next = plans.filter((plan) => String(plan.id) !== String(id))
  if (next.length === plans.length) return false
  await savePricingPlans(coachId, next)
  return true
}

const listCertificates = async (studentId) => {
  const rows = await db.query(
    `SELECT cert.*, c.title AS course_title, c.category
     FROM certificates cert
     JOIN courses c ON c.id = cert.course_id
     WHERE cert.student_id = ?
     ORDER BY cert.issued_at DESC`,
    [studentId]
  )
  return rows.map((row) => ({
    id: row.id,
    certificateNo: row.certificate_no,
    fileUrl: row.file_url || '',
    issuedAt: row.issued_at,
    course: { id: row.course_id, title: row.course_title, category: row.category },
    enrollmentId: row.enrollment_id,
  }))
}

const autoIssueCertificates = async (studentId) => {
  const completed = await db.query(
    `SELECT e.*
     FROM enrollments e
     LEFT JOIN certificates c ON c.enrollment_id = e.id
     WHERE e.student_id = ? AND e.progress >= 100 AND c.id IS NULL`,
    [studentId]
  )
  for (const enrollment of completed) {
    await db.query(
      `INSERT INTO certificates (id, student_id, course_id, enrollment_id, certificate_no, file_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        makeId('cert'),
        studentId,
        enrollment.course_id,
        enrollment.id,
        `LF-${Date.now()}-${String(enrollment.course_id).slice(-4).toUpperCase()}`,
        null,
      ]
    )
  }
  return listCertificates(studentId)
}

module.exports = {
  listMaterials,
  createMaterial,
  removeMaterial,
  listPricingPlans,
  createPricingPlan,
  updatePricingPlan,
  removePricingPlan,
  listCertificates,
  autoIssueCertificates,
}

