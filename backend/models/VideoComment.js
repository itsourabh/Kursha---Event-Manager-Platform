const mongoose = require("mongoose");

const videoCommentSchema = new mongoose.Schema({
  video: { type: mongoose.Schema.Types.ObjectId, ref: "Content", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  authorName: { type: String, required: true, trim: true, maxlength: 100 },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
}, { timestamps: true });

videoCommentSchema.index({ video: 1, createdAt: 1 });

module.exports = mongoose.model("VideoComment", videoCommentSchema);
