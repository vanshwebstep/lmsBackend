const { placeholder } = require('../controllers/placeholder.controller')
const { auth } = require('../middleware/auth')

const register = (route) => {
  route('POST', '/api/upload/image', [auth(), placeholder('Image upload')])
  route('POST', '/api/upload/video', [auth(), placeholder('Video upload')])
  route('POST', '/api/upload/document', [auth(), placeholder('Document upload')])
}

module.exports = { register }