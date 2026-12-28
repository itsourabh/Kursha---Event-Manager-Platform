const assert = require("node:assert/strict");
const test = require("node:test");
const { getPageData, isPagePublicAt, validatePage } = require("../controllers/pageController");

const validPage = (overrides = {}) => ({
  title: "Contact us",
  slug: "contact-us",
  navLabel: "",
  sections: [{ type: "paragraph", text: "Get in touch.", url: "", altText: "", label: "" }],
  layout: "standard",
  status: "published",
  publishAt: null,
  seoTitle: "",
  seoDescription: "",
  showInMainNav: false,
  showInFooter: false,
  ...overrides,
});

test("accepts a complete published page and rejects unsafe section URLs", () => {
  assert.equal(validatePage(validPage()), null);

  const sidebarPage = validPage({
    sections: [{ type: "paragraph", placement: "sidebar", text: "Details.", url: "", altText: "", label: "" }],
  });
  assert.equal(validatePage(sidebarPage), null);

  const invalidPlacementPage = validPage({
    sections: [{ type: "paragraph", placement: "footer", text: "Details.", url: "", altText: "", label: "" }],
  });
  assert.equal(validatePage(invalidPlacementPage), "Choose a valid section placement.");

  const unsafePage = validPage({
    sections: [{ type: "link", text: "", url: "javascript:alert(1)", altText: "", label: "Open" }],
  });
  assert.equal(validatePage(unsafePage), "Section URLs must use HTTP(S) or a site-relative path.");
});

test("requires future publication time and complete sections for scheduled pages", () => {
  const missingTime = validPage({ status: "scheduled", publishAt: null });
  assert.equal(validatePage(missingTime), "Choose a valid publication date and time.");

  const missingContent = validPage({
    status: "scheduled",
    publishAt: new Date(Date.now() + 60_000),
    sections: [],
  });
  assert.equal(validatePage(missingContent), "Add at least one content section before publication.");
});

test("clears a scheduled time when changing to a non-scheduled status", () => {
  const data = getPageData(
    { status: "published" },
    { title: "Contact us", slug: "contact-us", status: "scheduled", publishAt: new Date(Date.now() + 60_000) }
  );
  assert.equal(data.publishAt, null);
});

test("public page query includes published and due scheduled pages only", () => {
  const now = new Date();
  assert.deepEqual(isPagePublicAt(now), {
    status: { $in: ["published", "scheduled"] },
    $or: [{ publishAt: null }, { publishAt: { $lte: now } }],
  });
});
