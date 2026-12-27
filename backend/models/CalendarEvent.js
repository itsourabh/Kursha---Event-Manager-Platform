const mongoose = require("mongoose");

const calendarCommentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  authorName: { type: String, required: true, trim: true, maxlength: 100 },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const calendarEventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, default: "" },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, default: null },
  allDay: { type: Boolean, default: true },
  location: { type: String, trim: true, default: "" },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  status: { type: String, enum: ["draft", "published", "archived"], default: "draft" },
  comments: { type: [calendarCommentSchema], default: [] },
}, { timestamps: true });

calendarEventSchema.index({ startsAt: 1, status: 1 });
module.exports = mongoose.model("CalendarEvent", calendarEventSchema);
