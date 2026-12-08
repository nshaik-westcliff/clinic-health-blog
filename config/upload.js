// Image upload settings (multer): jpg/png/webp only, max 2 MB,
// saved to public/uploads/ under a random name so files can't collide
// and uploaded names can't contain anything nasty.
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const storage = multer.diskStorage({
  destination: path.join(__dirname, '..', 'public', 'uploads'),
  filename: (req, file, cb) => {
    // random 24-hex-char name + the extension for its real mime type
    cb(null, crypto.randomBytes(12).toString('hex') + ALLOWED[file.mimetype]);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    cb(new Error('Only JPG, PNG or WebP images are allowed.'));
  }
});

// Middleware for a single optional "image" field. Instead of crashing on a
// bad file, we store a friendly message in req.fileError so the form can
// show it next to the other validation errors.
function postImage(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (err) {
      req.fileError =
        err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
          ? 'Image must be 2 MB or smaller.'
          : err.message;
    }
    next();
  });
}

module.exports = { postImage };
