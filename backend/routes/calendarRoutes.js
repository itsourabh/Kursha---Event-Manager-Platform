const express = require("express");
const { protect, optionalProtect, admin } = require("../middleware/authAdminMiddleware");
const controller = require("../controllers/calendarController");
const router = express.Router();

router.get("/", optionalProtect, controller.listEvents);
router.post("/:id/comments", protect, controller.addComment);
router.post("/", protect, admin, controller.createEvent);
router.patch("/:id", protect, admin, controller.updateEvent);
router.put("/:id", protect, admin, controller.updateEvent);
router.delete("/:id", protect, admin, controller.deleteEvent);

module.exports = router;
