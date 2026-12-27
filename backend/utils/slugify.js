module.exports = (value) => String(value || "")
  .normalize("NFKC")
  .toLowerCase()
  .trim()
  .replace(/[^\p{L}\p{N}]+/gu, "-")
  .replace(/^-+|-+$/g, "");
