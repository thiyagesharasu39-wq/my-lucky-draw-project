const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const { AuthError } = require('../services/authService');

const TEXTURE_UPLOAD_ROOT = path.join(__dirname, '..', 'uploads', 'textures');
const MAX_TEXTURE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

fs.mkdirSync(TEXTURE_UPLOAD_ROOT, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(TEXTURE_UPLOAD_ROOT, { recursive: true });
    cb(null, TEXTURE_UPLOAD_ROOT);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.png';
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `tex-${uniqueSuffix}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(mime)) {
    return cb(
      new AuthError('Only JPG, PNG, and WEBP texture files are allowed.', 400)
    );
  }
  return cb(null, true);
}

const uploadSingleTexture = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_TEXTURE_SIZE_BYTES,
    files: 1,
  },
}).single('texture');

function handleTextureUpload(req, res, next) {
  uploadSingleTexture(req, res, (err) => {
    if (!err) {
      return next();
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Texture file must be 10 MB or smaller.',
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }
    if (err instanceof AuthError) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  });
}

module.exports = {
  TEXTURE_UPLOAD_ROOT,
  MAX_TEXTURE_SIZE_BYTES,
  handleTextureUpload,
};
