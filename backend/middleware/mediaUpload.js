const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const uploadDirectory = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, "");
    callback(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`);
  },
});

module.exports = multer({
  storage,
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = /^(image\/(jpeg|png|gif|webp|svg\+xml)|video\/(mp4|webm|quicktime)|application\/pdf)$/i;
    if (!allowed.test(file.mimetype)) return callback(Object.assign(new Error("Only images, MP4/WebM videos, and PDF files are allowed"), { status: 415 }));
    return callback(null, true);
  },
});
