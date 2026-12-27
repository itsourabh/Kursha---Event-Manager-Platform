const express = require("express");
const { protect, admin } = require("../middleware/authAdminMiddleware");
const controller = require("../controllers/categoryController");
const router = express.Router();

router.get("/", controller.listCategories);
router.post("/", protect, admin, controller.createCategory);
router.get("/:id/subcategories", controller.listSubcategories);
router.post("/:id/subcategories", protect, admin, controller.createSubcategory);
router.patch("/:id", protect, admin, controller.updateCategory);
router.put("/:id", protect, admin, controller.updateCategory);
router.delete("/:id", protect, admin, controller.deleteCategory);

module.exports = router;
