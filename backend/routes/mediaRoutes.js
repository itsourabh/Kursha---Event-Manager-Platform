const express = require("express");
const { protect, admin } = require("../middleware/authAdminMiddleware");
const upload = require("../middleware/mediaUpload");
const controller = require("../controllers/mediaController");
const router = express.Router();

router.get("/", protect, admin, controller.listMedia);
router.post("/", protect, admin, upload.single("file"), controller.uploadMedia);
router.patch("/:id", protect, admin, controller.updateMedia);
router.put("/:id", protect, admin, controller.updateMedia);
router.delete("/:id", protect, admin, controller.deleteMedia);

module.exports = router;
