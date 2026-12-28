const Page = require("../models/Page");

const pageStatuses = new Set(["draft", "published", "unpublished", "scheduled"]);
const pageLayouts = new Set(["standard", "wide", "landing"]);
const sectionTypes = new Set(["heading", "paragraph", "image", "banner", "video", "link", "button"]);
const sectionPlacements = new Set(["main", "sidebar"]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const publicPageFields = "title slug navLabel sections layout status publishAt publishedAt seoTitle seoDescription showInMainNav showInFooter createdAt updatedAt";

const isSafeUrl = (value) => {
  if (!value) return true;
  const url = String(value).trim();
  if (/[\u0000-\u001f\\]/.test(url)) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:";
  } catch {
    return false;
  }
};

const normalizeSection = (section) => ({
  type: section.type,
  placement: section.placement === undefined ? "main" : section.placement,
  level: Number(section.level) === 3 ? 3 : 2,
  text: String(section.text || "").trim(),
  url: String(section.url || "").trim(),
  altText: String(section.altText || "").trim(),
  label: String(section.label || "").trim(),
});

const validatePage = (page) => {
  if (!String(page.title || "").trim()) return "Page title is required.";
  if (page.title.length > 160) return "Page title must be 160 characters or fewer.";
  if (!String(page.slug || "").trim() || !slugPattern.test(page.slug)) {
    return "Slug must use lowercase letters, numbers, and hyphens only.";
  }
  if (page.slug.length > 100) return "Slug must be 100 characters or fewer.";
  if (page.navLabel.length > 50) return "Navigation label must be 50 characters or fewer.";
  if (page.seoTitle.length > 70) return "SEO title must be 70 characters or fewer.";
  if (page.seoDescription.length > 160) return "SEO description must be 160 characters or fewer.";
  if (!pageStatuses.has(page.status)) return "Choose a valid page status.";
  if (!pageLayouts.has(page.layout)) return "Choose a valid page layout.";
  if (typeof page.showInMainNav !== "boolean" || typeof page.showInFooter !== "boolean") {
    return "Menu visibility settings must be true or false.";
  }
  if (!Array.isArray(page.sections) || page.sections.length > 80) {
    return "A page may contain up to 80 sections.";
  }
  if (page.publishAt && Number.isNaN(new Date(page.publishAt).getTime())) {
    return "Choose a valid publication date and time.";
  }
  if (page.status === "scheduled" && (!page.publishAt || Number.isNaN(new Date(page.publishAt).getTime()))) {
    return "Choose a valid publication date and time.";
  }
  if (page.status === "scheduled" && new Date(page.publishAt) <= new Date()) {
    return "Scheduled publication must be set in the future.";
  }

  for (const section of page.sections) {
    if (!sectionTypes.has(section.type)) return "A page section has an invalid type.";
    if (!sectionPlacements.has(section.placement === undefined ? "main" : section.placement)) {
      return "Choose a valid section placement.";
    }
    if (section.text.length > 30000 || section.url.length > 2048 || section.altText.length > 300 || section.label.length > 160) {
      return "A page section contains a value that is too long.";
    }
    if (!isSafeUrl(section.url)) return "Section URLs must use HTTP(S) or a site-relative path.";
    if (section.type === "video" && section.url) {
      try {
        const host = new URL(section.url).hostname.toLowerCase();
        const videoHosts = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com", "vimeo.com", "www.vimeo.com", "player.vimeo.com"];
        const approvedHost = videoHosts.some((approved) => host === approved || host.endsWith(`.${approved}`));
        const directVideo = /\.(mp4|webm|mov)(?:$|[?#])/i.test(section.url);
        if (!approvedHost && !directVideo) return "Video sections need a YouTube, Vimeo, or direct video URL.";
      } catch {
        return "Enter a valid video URL.";
      }
    }
  }

  if (["published", "scheduled"].includes(page.status)) {
    if (page.sections.length === 0) return "Add at least one content section before publication.";
    for (const section of page.sections) {
      if (["heading", "paragraph"].includes(section.type) && !section.text) {
        return "Complete or remove empty heading and paragraph sections before publication.";
      }
      if (["image", "banner", "video", "link", "button"].includes(section.type) && !section.url) {
        return "Complete or remove sections with missing URLs before publication.";
      }
      if (["link", "button"].includes(section.type) && !section.label) {
        return "Links and buttons need a visible label before publication.";
      }
    }
  }
  return null;
};

const getPageData = (body, existingPage) => {
  const status = body.status === undefined ? existingPage?.status || "draft" : body.status;
  return {
    title: body.title === undefined ? existingPage?.title || "" : String(body.title).trim(),
    slug: body.slug === undefined ? existingPage?.slug || "" : String(body.slug).trim().toLowerCase(),
    navLabel: body.navLabel === undefined ? existingPage?.navLabel || "" : String(body.navLabel).trim(),
    sections: body.sections === undefined
      ? existingPage?.sections || []
      : Array.isArray(body.sections)
        ? body.sections.map((section) => (
          section && typeof section === "object" ? normalizeSection(section) : { type: "" }
        ))
        : body.sections,
    layout: body.layout === undefined ? existingPage?.layout || "standard" : body.layout,
    status,
    publishAt: status !== "scheduled"
      ? null
      : body.publishAt === undefined
        ? existingPage?.publishAt || null
        : body.publishAt ? new Date(body.publishAt) : null,
    seoTitle: body.seoTitle === undefined ? existingPage?.seoTitle || "" : String(body.seoTitle).trim(),
    seoDescription: body.seoDescription === undefined ? existingPage?.seoDescription || "" : String(body.seoDescription).trim(),
    showInMainNav: body.showInMainNav === undefined ? existingPage?.showInMainNav || false : body.showInMainNav,
    showInFooter: body.showInFooter === undefined ? existingPage?.showInFooter || false : body.showInFooter,
  };
};

const isPagePublicAt = (now) => ({
  status: { $in: ["published", "scheduled"] },
  $or: [{ publishAt: null }, { publishAt: { $lte: now } }],
});

const toPublicPage = (page) => ({
  _id: page._id,
  title: page.title,
  slug: page.slug,
  sections: page.sections,
  layout: page.layout,
  seoTitle: page.seoTitle,
  seoDescription: page.seoDescription,
});

const listAdminPages = async (_req, res) => {
  const pages = await Page.find().sort({ updatedAt: -1 }).lean();
  return res.json({ items: pages });
};

const getAdminPage = async (req, res) => {
  const page = await Page.findById(req.params.id);
  if (!page) return res.status(404).json({ message: "Page not found." });
  return res.json(page);
};

const getPublicPage = async (req, res) => {
  const page = await Page.findOne({
    slug: req.params.slug,
    ...isPagePublicAt(new Date()),
  }).select(publicPageFields).lean();
  if (!page) return res.status(404).json({ message: "Page not found." });
  return res.json(toPublicPage(page));
};

const listMenuPages = async (req, res) => {
  const menuField = req.params.location === "main"
    ? "showInMainNav"
    : req.params.location === "footer"
      ? "showInFooter"
      : null;
  if (!menuField) return res.status(404).json({ message: "Menu not found." });

  const pages = await Page.find({
    [menuField]: true,
    ...isPagePublicAt(new Date()),
  }).select("title slug navLabel").sort({ navLabel: 1, title: 1 }).lean();
  return res.json(pages.map(({ title, slug, navLabel }) => ({
    title,
    slug,
    label: navLabel || title,
  })));
};

const createPage = async (req, res) => {
  const data = getPageData(req.body || {});
  const validationError = validatePage(data);
  if (validationError) return res.status(400).json({ message: validationError });

  try {
    const now = new Date();
    const page = await Page.create({
      ...data,
      publishedAt: data.status === "published" ? now : null,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });
    return res.status(201).json(page);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That page slug is already in use." });
    throw error;
  }
};

const updatePage = async (req, res) => {
  const page = await Page.findById(req.params.id);
  if (!page) return res.status(404).json({ message: "Page not found." });
  const data = getPageData(req.body || {}, page);
  const validationError = validatePage(data);
  if (validationError) return res.status(400).json({ message: validationError });

  try {
    Object.assign(page, data, { updatedBy: req.user._id });
    if (data.status === "published" && page.publishedAt === null) page.publishedAt = new Date();
    if (data.status !== "published") page.publishedAt = null;
    await page.save();
    return res.json(page);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That page slug is already in use." });
    throw error;
  }
};

const deletePage = async (req, res) => {
  const page = await Page.findByIdAndDelete(req.params.id);
  if (!page) return res.status(404).json({ message: "Page not found." });
  return res.json({ message: "Page deleted." });
};

module.exports = {
  listAdminPages,
  getAdminPage,
  getPublicPage,
  listMenuPages,
  createPage,
  updatePage,
  deletePage,
  getPageData,
  validatePage,
  isPagePublicAt,
};
