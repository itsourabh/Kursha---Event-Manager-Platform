const express = require("express");
const { protect, admin } = require("../middleware/authAdminMiddleware");
const controller = require("../controllers/pageController");

const router = express.Router();

router.get("/menu/:location", controller.listMenuPages);
router.get("/public/:slug", controller.getPublicPage);
router.get("/admin", protect, admin, controller.listAdminPages);
router.get("/admin/:id", protect, admin, controller.getAdminPage);
router.post("/", protect, admin, controller.createPage);
router.put("/:id", protect, admin, controller.updatePage);
router.delete("/:id", protect, admin, controller.deletePage);

module.exports = router;
