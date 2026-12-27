const express = require("express");
const { protect, optionalProtect, admin } = require("../middleware/authAdminMiddleware");
const controller = require("../controllers/contentController");
const router = express.Router();

router.get("/admin/:type", protect, admin, controller.listManagedContent);
router.get("/admin/:type/:id", protect, admin, controller.getContent);
router.get("/videos/:id/comments", controller.listVideoComments);
router.post("/videos/:id/comments", protect, controller.addVideoComment);
router.post("/videos/:id/like", protect, controller.toggleVideoLike);
router.post("/videos/:id/save", protect, controller.toggleVideoSave);
router.get("/:type", optionalProtect, controller.listContent);
router.get("/:type/:id", optionalProtect, controller.getContent);
router.post("/:type", protect, admin, controller.createContent);
router.patch("/:type/:id", protect, admin, controller.updateContent);
router.put("/:type/:id", protect, admin, controller.updateContent);
router.delete("/:type/:id", protect, admin, controller.deleteContent);

module.exports = router;
