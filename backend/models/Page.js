const mongoose = require("mongoose");

const pageSectionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ["heading", "paragraph", "image", "banner", "video", "link", "button"],
    required: true,
  },
  placement: { type: String, enum: ["main", "sidebar"], default: "main" },
  level: { type: Number, enum: [2, 3], default: 2 },
  text: { type: String, trim: true, default: "", maxlength: 30000 },
  url: { type: String, trim: true, default: "", maxlength: 2048 },
  altText: { type: String, trim: true, default: "", maxlength: 300 },
  label: { type: String, trim: true, default: "", maxlength: 160 },
}, { _id: true });

const pageSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 100,
    match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  },
  navLabel: { type: String, trim: true, default: "", maxlength: 50 },
  sections: { type: [pageSectionSchema], default: [] },
  layout: { type: String, enum: ["standard", "wide", "landing"], default: "standard" },
  status: { type: String, enum: ["draft", "published", "unpublished", "scheduled"], default: "draft" },
  publishAt: { type: Date, default: null },
  publishedAt: { type: Date, default: null },
  seoTitle: { type: String, trim: true, default: "", maxlength: 70 },
  seoDescription: { type: String, trim: true, default: "", maxlength: 160 },
  showInMainNav: { type: Boolean, default: false },
  showInFooter: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

pageSchema.index({ slug: 1 }, { unique: true });
pageSchema.index({ status: 1, publishAt: 1 });
pageSchema.index({ showInMainNav: 1, status: 1 });
pageSchema.index({ showInFooter: 1, status: 1 });

module.exports = mongoose.model("Page", pageSchema);
