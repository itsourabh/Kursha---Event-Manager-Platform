const CalendarEvent = require("../models/CalendarEvent");

const listEvents = async (req, res) => {
  const filter = {};
  if (["admin", "superadmin"].includes(req.user?.role)) {
    if (req.query.status) filter.status = req.query.status;
  } else {
    filter.status = "published";
  }
  if (req.query.from || req.query.to) {
    filter.startsAt = {};
    if (req.query.from) filter.startsAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.startsAt.$lte = new Date(req.query.to);
  }
  const events = await CalendarEvent.find(filter).populate("category", "name slug").sort({ startsAt: 1 });
  return res.json(events);
};

const createEvent = async (req, res) => {
  if (!req.body.title || !req.body.startsAt) return res.status(400).json({ message: "Title and startsAt are required" });
  const event = await CalendarEvent.create(req.body);
  return res.status(201).json(event);
};

const updateEvent = async (req, res) => {
  const event = await CalendarEvent.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!event) return res.status(404).json({ message: "Calendar event not found" });
  return res.json(event);
};

const deleteEvent = async (req, res) => {
  const event = await CalendarEvent.findByIdAndDelete(req.params.id);
  if (!event) return res.status(404).json({ message: "Calendar event not found" });
  return res.json({ message: "Calendar event deleted" });
};

const addComment = async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message) return res.status(400).json({ message: "Comment is required" });
  if (message.length > 1000) return res.status(400).json({ message: "Comment must be 1000 characters or fewer" });

  const event = await CalendarEvent.findById(req.params.id);
  if (!event) return res.status(404).json({ message: "Calendar event not found" });
  if (!["admin", "superadmin"].includes(req.user.role) && event.status !== "published") {
    return res.status(404).json({ message: "Calendar event not found" });
  }

  event.comments.push({
    user: req.user._id,
    authorName: req.user.name,
    message,
  });
  await event.save();
  return res.status(201).json(event.comments[event.comments.length - 1]);
};

module.exports = { listEvents, createEvent, updateEvent, deleteEvent, addComment };
