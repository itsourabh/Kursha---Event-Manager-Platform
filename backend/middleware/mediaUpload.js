const multer = require("multer");

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = /^(image\/(jpeg|png|gif|webp|svg\+xml)|video\/(mp4|webm|quicktime)|application\/pdf)$/i;
    if (!allowed.test(file.mimetype)) return callback(Object.assign(new Error("Only images, MP4/WebM videos, and PDF files are allowed"), { status: 415 }));
    return callback(null, true);
  },
});
