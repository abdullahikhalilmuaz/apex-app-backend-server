const mongoose = require("mongoose");

const ExamGroupSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    label: { type: String, default: "" },
    term: { type: String, required: true },
    session: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { collection: "exam_groups", timestamps: true },
);

module.exports = mongoose.model("ExamGroup", ExamGroupSchema);