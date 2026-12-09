const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const { AuthError } = require('../services/authService');

const BRAND_UPLOAD_ROOT = path.join(__dirname, '..', 'uploads', 'brands');
const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

fs.mkdirSync(BRAND_UPLOAD_ROOT, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(BRAND_UPLOAD_ROOT, { recursive: true });
    cb(null, BRAND_UPLOAD_ROOT);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.png';
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `brand-${uniqueSuffix}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(mime)) {
    return cb(
      new AuthError('Only JPG, JPEG, PNG, and WEBP logo files are allowed.', 400)
    );
  }
  return cb(null, true);
}

const uploadSingleLogo = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_LOGO_SIZE_BYTES,
    files: 1,
  },
}).single('logo');

function handleBrandLogoUpload(req, res, next) {
  uploadSingleLogo(req, res, (err) => {
    if (!err) {
      return next();
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Brand logo must be 5 MB or smaller.',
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
  BRAND_UPLOAD_ROOT,
  MAX_LOGO_SIZE_BYTES,
  handleBrandLogoUpload,
};
