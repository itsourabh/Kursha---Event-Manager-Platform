const fs = require("fs/promises");
const path = require("path");
const Media = require("../models/Media");
const cloudinary = require("../config/cloudinary");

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
  const missingConfig = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]
    .filter((key) => !process.env[key]);
  if (missingConfig.length) {
    return res.status(503).json({ message: `Cloudinary is not configured. Set ${missingConfig.join(", ")}.` });
  }

  let asset;
  try {
    asset = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: "kursha", resource_type: "auto" },
        (error, result) => {
          if (error) return reject(error);
          if (!result) return reject(new Error("Cloudinary returned no upload result"));
          return resolve(result);
        }
      );
      uploadStream.end(req.file.buffer);
    });
    if (!asset.public_id || !asset.resource_type || !asset.secure_url) {
      throw new Error("Cloudinary returned incomplete upload details");
    }

    const item = await Media.create({
      originalName: req.file.originalname,
      filename: asset.public_id,
      url: asset.secure_url,
      storageProvider: "cloudinary",
      publicId: asset.public_id,
      resourceType: asset.resource_type,
      mimeType: req.file.mimetype,
      size: req.file.size,
      altText: req.body.altText || "",
      caption: req.body.caption || "",
      category: req.body.category || null,
      uploadedBy: req.user._id,
    });
    return res.status(201).json(item);
  } catch (error) {
    if (asset?.public_id && asset.resource_type) {
      try {
        await cloudinary.uploader.destroy(asset.public_id, { resource_type: asset.resource_type });
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed after upload error:", cleanupError);
      }
    }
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

  if (item.storageProvider === "cloudinary") {
    if (!item.publicId || !item.resourceType) {
      throw new Error("Cloudinary media is missing its deletion metadata");
    }
    const result = await cloudinary.uploader.destroy(item.publicId, {
      resource_type: item.resourceType,
    });
    if (!["ok", "not found"].includes(result.result)) {
      throw new Error("Cloudinary did not delete the media asset");
    }
  } else {
    try {
      await fs.unlink(path.join(__dirname, "..", "uploads", item.filename));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  await item.deleteOne();
  return res.json({ message: "Media item deleted" });
};

module.exports = { listMedia, uploadMedia, updateMedia, deleteMedia };
