const mongoose = require("mongoose");

const contentSchema = new mongoose.Schema({
  type: { type: String, enum: ["blog", "creative", "video", "news", "article", "page"], required: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  slug: { type: String, required: true, trim: true, lowercase: true },
  summary: { type: String, trim: true, maxlength: 500, default: "" },
  body: { type: String, default: "" },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  subcategory: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  coverMedia: { type: mongoose.Schema.Types.ObjectId, ref: "Media", default: null },
  imageUrl: {
    type: String,
    trim: true,
    default: "",
    validate: {
      validator: (value) => !value || /^https?:\/\//i.test(value),
      message: "Image URL must use HTTP or HTTPS",
    },
  },
  media: [{ type: mongoose.Schema.Types.ObjectId, ref: "Media" }],
  videoUrl: { type: String, trim: true, default: "" },
  likes: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], default: [], select: false },
  savedBy: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], default: [], select: false },
  tags: [{ type: String, trim: true }],
  status: { type: String, enum: ["draft", "published", "archived"], default: "draft" },
  featured: { type: Boolean, default: false },
  publishedAt: { type: Date, default: null },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });

contentSchema.index({ type: 1, slug: 1 }, { unique: true });
contentSchema.index({ type: 1, status: 1, publishedAt: -1 });
module.exports = mongoose.model("Content", contentSchema);
