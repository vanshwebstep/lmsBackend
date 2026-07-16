const coachController = require('../controllers/coach.controller')
const assignmentController = require('../controllers/assignment.controller')
const { placeholder } = require('../controllers/placeholder.controller')
const { auth } = require('../middleware/auth')
const { ROLES } = require('../constants')

const coachOnly = auth([ROLES.COACH])

const register = (route) => {
  route('GET', '/api/coach/stats', [coachOnly, coachController.stats])
  route('GET', '/api/coach/students', [coachOnly, coachController.students])
  route('GET', '/api/coach/earnings', [coachOnly, coachController.earnings])
  route('GET', '/api/coach/lessons', [coachOnly, placeholder('Lessons')])
  route('GET', '/api/coach/topics', [coachOnly, placeholder('Topics')])
  route('GET', '/api/coach/quizzes', [coachOnly, placeholder('Quizzes')])
  route('GET', '/api/coach/assignments', [coachOnly, assignmentController.list])
  route('POST', '/api/coach/assignments', [coachOnly, assignmentController.create])
  route('PUT', '/api/coach/assignments/:id', [coachOnly, assignmentController.update])
  route('PATCH', '/api/coach/assignments/:id', [coachOnly, assignmentController.update])
  route('DELETE', '/api/coach/assignments/:id', [coachOnly, assignmentController.remove])
  route('GET', '/api/coach/materials', [coachOnly, placeholder('Materials')])
  route('GET', '/api/coach/pricing-plans', [coachOnly, placeholder('Pricing plans')])
}

module.exports = { register }