const studentController = require('../controllers/student.controller')
const { placeholder } = require('../controllers/placeholder.controller')
const { auth } = require('../middleware/auth')
const { ROLES } = require('../constants')

const studentOnly = auth([ROLES.STUDENT])

const register = (route) => {
  route('GET', '/api/student/stats', [studentOnly, studentController.stats])
  route('GET', '/api/student/courses/enrolled', [studentOnly, studentController.enrolledCourses])
  route('GET', '/api/student/progress', [studentOnly, placeholder('Progress')])
  route('GET', '/api/student/quizzes', [studentOnly, placeholder('Student quizzes')])
  route('GET', '/api/student/assignments', [studentOnly, placeholder('Student assignments')])
  route('GET', '/api/student/certificates', [studentOnly, placeholder('Certificates')])
}

module.exports = { register }