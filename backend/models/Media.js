const mongoose = require("mongoose");

const mediaSchema = new mongoose.Schema({
  originalName: { type: String, required: true },
  filename: { type: String, required: true, unique: true },
  url: { type: String, required: true },
  storageProvider: { type: String, enum: ["local", "cloudinary"], default: "local" },
  publicId: { type: String, default: null },
  resourceType: { type: String, default: null },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  altText: { type: String, trim: true, default: "" },
  caption: { type: String, trim: true, default: "" },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });

module.exports = mongoose.model("Media", mediaSchema);
