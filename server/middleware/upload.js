const multer = require('multer')
const path = require('path')
const fs = require('fs')

const UPLOADS_DIR = path.join(__dirname, '../uploads')

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const folder = path.join(UPLOADS_DIR, String(req.user?.id || 'tmp'))
    fs.mkdirSync(folder, { recursive: true })
    cb(null, folder)
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname) || '.jpg'
    cb(null, `${Date.now()}${ext}`)
  },
})

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) cb(null, true)
  else cb(new Error('Apenas imagens são permitidas'), false)
}

const upload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } })

module.exports = { upload, UPLOADS_DIR }
