const Category = require("../models/Category");
const Content = require("../models/Content");
const Media = require("../models/Media");
const slugify = require("../utils/slugify");

const listCategories = async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();
  if (req.query.tree !== "true") return res.json(categories);

  const byId = new Map(categories.map((item) => [String(item._id), { ...item, children: [] }]));
  const tree = [];
  for (const category of byId.values()) {
    const parent = category.parent && byId.get(String(category.parent));
    if (parent) parent.children.push(category);
    else tree.push(category);
  }
  return res.json(tree);
};

const createCategory = async (req, res) => {
  const { name, description = "", parentId = null } = req.body;
  if (!String(name || "").trim()) return res.status(400).json({ message: "Category name is required" });
  if (parentId && !(await Category.exists({ _id: parentId }))) {
    return res.status(404).json({ message: "Parent category not found" });
  }
  const category = await Category.create({ name, slug: slugify(req.body.slug || name), description, parent: parentId });
  return res.status(201).json(category);
};

const listSubcategories = async (req, res) => {
  const parent = await Category.findById(req.params.id);
  if (!parent) return res.status(404).json({ message: "Category not found" });
  return res.json(await Category.find({ parent: parent._id, isActive: true }).sort({ name: 1 }));
};

const createSubcategory = async (req, res) => {
  req.body.parentId = req.params.id;
  return createCategory(req, res);
};

const updateCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: "Category not found" });
  if (req.body.name !== undefined) category.name = req.body.name;
  if (req.body.slug !== undefined || req.body.name !== undefined) category.slug = slugify(req.body.slug || req.body.name);
  if (req.body.description !== undefined) category.description = req.body.description;
  if (req.body.isActive !== undefined) category.isActive = req.body.isActive;
  if (req.body.parentId !== undefined) {
    if (req.body.parentId && String(req.body.parentId) === String(category._id)) {
      return res.status(400).json({ message: "A category cannot be its own parent" });
    }
    category.parent = req.body.parentId || null;
  }
  await category.save();
  return res.json(category);
};

const deleteCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: "Category not found" });
  const [children, content, media] = await Promise.all([
    Category.exists({ parent: category._id }),
    Content.exists({ category: category._id }),
    Media.exists({ category: category._id }),
  ]);
  if (children || content || media) return res.status(409).json({ message: "Move or remove this category's child items first" });
  await category.deleteOne();
  return res.json({ message: "Category deleted" });
};

module.exports = { listCategories, createCategory, listSubcategories, createSubcategory, updateCategory, deleteCategory };
