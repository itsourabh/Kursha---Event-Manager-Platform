const fs = require("fs/promises");
const path = require("path");
const Media = require("../models/Media");

const listMedia = async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.mimeType) filter.mimeType = new RegExp(`^${String(req.query.mimeType).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const [items, total] = await Promise.all([
    Media.find(filter).populate("category", "name slug").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Media.countDocuments(filter),
  ]);
  return res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
};

const uploadMedia = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Select a file to upload using the 'file' field" });
  try {
    const item = await Media.create({
      originalName: req.file.originalname,
      filename: req.file.filename,
      url: `/uploads/${req.file.filename}`,
      mimeType: req.file.mimetype,
      size: req.file.size,
      altText: req.body.altText || "",
      caption: req.body.caption || "",
      category: req.body.category || null,
      uploadedBy: req.user._id,
    });
    return res.status(201).json(item);
  } catch (error) {
    await fs.unlink(req.file.path).catch(() => {});
    throw error;
  }
};

const updateMedia = async (req, res) => {
  const allowed = ["altText", "caption", "category"];
  const updates = {};
  for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key] || null;
  const item = await Media.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).populate("category", "name slug");
  if (!item) return res.status(404).json({ message: "Media item not found" });
  return res.json(item);
};

const deleteMedia = async (req, res) => {
  const item = await Media.findById(req.params.id);
  if (!item) return res.status(404).json({ message: "Media item not found" });
  await item.deleteOne();
  await fs.unlink(path.join(__dirname, "..", "uploads", item.filename)).catch(() => {});
  return res.json({ message: "Media item deleted" });
};

module.exports = { listMedia, uploadMedia, updateMedia, deleteMedia };
