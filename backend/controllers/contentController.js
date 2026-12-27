const Content = require("../models/Content");
const Category = require("../models/Category");
const VideoComment = require("../models/VideoComment");
const slugify = require("../utils/slugify");

const types = { blogs: "blog", creatives: "creative", videos: "video", news: "news", articles: "article", pages: "page" };
const objectIdPattern = /^[a-f\d]{24}$/i;
const getType = (req, res) => {
  const type = types[req.params.type];
  if (!type) res.status(404).json({ message: "Unknown content type" });
  return type;
};
const populate = (query) => query
  .populate({
    path: "category",
    select: "name slug parent",
    populate: { path: "parent", select: "name slug" },
  })
  .populate("subcategory", "name slug parent")
  .populate("coverMedia")
  .populate("media");
const validateCategorySelection = async (categoryId, subcategoryId) => {
  if (subcategoryId && !categoryId) return "Choose a category before selecting a subcategory.";
  if (!categoryId) return null;
  if (!objectIdPattern.test(String(categoryId))) return "Invalid category.";

  const category = await Category.findById(categoryId).select("parent");
  if (!category) return "Category not found.";
  if (category.parent) return "Choose a top-level category.";
  if (!subcategoryId) return null;
  if (!objectIdPattern.test(String(subcategoryId))) return "Invalid subcategory.";

  const subcategory = await Category.findById(subcategoryId).select("parent");
  if (!subcategory) return "Subcategory not found.";
  if (String(subcategory.parent) !== String(category._id)) {
    return "The selected subcategory does not belong to this category.";
  }
  return null;
};
const toResponseContent = (item, userId) => {
  const content = item.toObject();
  const likes = content.likes || [];
  const savedBy = content.savedBy || [];
  delete content.likes;
  delete content.savedBy;
  content.likeCount = likes.length;
  content.liked = Boolean(userId && likes.some((id) => String(id) === String(userId)));
  content.saved = Boolean(userId && savedBy.some((id) => String(id) === String(userId)));
  return content;
};

const listContent = async (req, res) => {
  const type = getType(req, res);
  if (!type) return;
  const filter = { type };
  if (["admin", "superadmin"].includes(req.user?.role) && req.query.status) {
    filter.status = req.query.status;
  } else if (!["admin", "superadmin"].includes(req.user?.role)) {
    filter.status = "published";
  }
  const categoryId = req.query.category || null;
  const subcategoryId = req.query.subcategory || null;
  if (categoryId || subcategoryId) {
    const categoryError = await validateCategorySelection(categoryId, subcategoryId);
    if (categoryError) return res.status(400).json({ message: categoryError });

    if (subcategoryId) {
      filter.$or = [
        { category: categoryId, subcategory: subcategoryId },
        { category: subcategoryId, subcategory: null },
      ];
    } else {
      filter.category = categoryId;
      filter.subcategory = null;
    }
  }
  if (req.query.featured === "true") filter.featured = true;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    populate(Content.find(filter).select("+likes +savedBy").sort({ publishedAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit)),
    Content.countDocuments(filter),
  ]);
  return res.json({ items: items.map((item) => toResponseContent(item, req.user?._id)), page, limit, total, pages: Math.ceil(total / limit) });
};

const listManagedContent = async (req, res) => {
  return listContent(req, res);
};

const getContent = async (req, res) => {
  const type = getType(req, res);
  if (!type) return;
  const isId = /^[a-f\d]{24}$/i.test(req.params.id);
  const filter = { type, [isId ? "_id" : "slug"]: req.params.id };
  if (!["admin", "superadmin"].includes(req.user?.role)) filter.status = "published";
  const item = await populate(Content.findOne(filter).select("+likes +savedBy"));
  if (!item) return res.status(404).json({ message: "Content not found" });
  return res.json(toResponseContent(item, req.user?._id));
};

const createContent = async (req, res) => {
  const type = getType(req, res);
  if (!type) return;
  if (!String(req.body.title || "").trim()) return res.status(400).json({ message: "Title is required" });
  const categoryError = await validateCategorySelection(req.body.category, req.body.subcategory);
  if (categoryError) return res.status(400).json({ message: categoryError });
  const data = { ...req.body, type, slug: slugify(req.body.slug || req.body.title), author: req.user._id };
  if (data.status === "published") data.publishedAt = data.publishedAt || new Date();
  const item = await Content.create(data);
  const createdItem = await populate(Content.findById(item._id).select("+likes +savedBy"));
  return res.status(201).json(toResponseContent(createdItem, req.user?._id));
};

const updateContent = async (req, res) => {
  const type = getType(req, res);
  if (!type) return;
  const item = await Content.findOne({ _id: req.params.id, type });
  if (!item) return res.status(404).json({ message: "Content not found" });
  const allowed = ["title", "slug", "summary", "body", "category", "subcategory", "coverMedia", "imageUrl", "media", "videoUrl", "tags", "status", "featured", "publishedAt"];
  if (req.body.category !== undefined || req.body.subcategory !== undefined) {
    const categoryId = req.body.category !== undefined ? req.body.category : item.category;
    const subcategoryId = req.body.subcategory !== undefined ? req.body.subcategory : item.subcategory;
    const categoryError = await validateCategorySelection(categoryId, subcategoryId);
    if (categoryError) return res.status(400).json({ message: categoryError });
  }
  for (const key of allowed) if (req.body[key] !== undefined) item[key] = req.body[key];
  if (req.body.slug !== undefined || req.body.title !== undefined) item.slug = slugify(req.body.slug || req.body.title);
  if (item.status === "published" && !item.publishedAt) item.publishedAt = new Date();
  await item.save();
  const updatedItem = await populate(Content.findById(item._id).select("+likes +savedBy"));
  return res.json(toResponseContent(updatedItem, req.user?._id));
};

const deleteContent = async (req, res) => {
  const type = getType(req, res);
  if (!type) return;
  const item = await Content.findOneAndDelete({ _id: req.params.id, type });
  if (!item) return res.status(404).json({ message: "Content not found" });
  return res.json({ message: "Content deleted" });
};

const findPublishedVideo = async (id, selectedFields = "") => {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  return Content.findOne({ _id: id, type: "video", status: "published" }).select(selectedFields);
};

const toggleVideoLike = async (req, res) => {
  const item = await findPublishedVideo(req.params.id, "+likes");
  if (!item) return res.status(404).json({ message: "Video not found" });
  const alreadyLiked = item.likes.some((id) => String(id) === String(req.user._id));
  if (alreadyLiked) item.likes.pull(req.user._id);
  else item.likes.addToSet(req.user._id);
  await item.save();
  return res.json({ liked: !alreadyLiked, likeCount: item.likes.length });
};

const toggleVideoSave = async (req, res) => {
  const item = await findPublishedVideo(req.params.id, "+savedBy");
  if (!item) return res.status(404).json({ message: "Video not found" });
  const alreadySaved = item.savedBy.some((id) => String(id) === String(req.user._id));
  if (alreadySaved) item.savedBy.pull(req.user._id);
  else item.savedBy.addToSet(req.user._id);
  await item.save();
  return res.json({ saved: !alreadySaved });
};

const listVideoComments = async (req, res) => {
  const video = await findPublishedVideo(req.params.id);
  if (!video) return res.status(404).json({ message: "Video not found" });
  const comments = await VideoComment.find({ video: video._id })
    .sort({ createdAt: 1 })
    .limit(100)
    .select("authorName message createdAt");
  return res.json({ comments });
};

const addVideoComment = async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message) return res.status(400).json({ message: "Comment is required" });
  if (message.length > 1000) return res.status(400).json({ message: "Comment must be 1000 characters or fewer" });
  const video = await findPublishedVideo(req.params.id);
  if (!video) return res.status(404).json({ message: "Video not found" });
  const comment = await VideoComment.create({
    video: video._id,
    user: req.user._id,
    authorName: req.user.name,
    message,
  });
  return res.status(201).json({
    comment: {
      _id: comment._id,
      authorName: comment.authorName,
      message: comment.message,
      createdAt: comment.createdAt,
    },
  });
};

module.exports = {
  listContent,
  listManagedContent,
  getContent,
  createContent,
  updateContent,
  deleteContent,
  toggleVideoLike,
  toggleVideoSave,
  listVideoComments,
  addVideoComment,
};
