import mongoose from "mongoose";

const ExamGroupSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    label: { type: String, default: "" },        // e.g. "First Term 2026/2027"
    term: { type: String, required: true },
    session: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    expiresAt: { type: Date, default: null },    // null = never expires
  },
  { collection: "exam_groups", timestamps: true },
);

export default mongoose.models.ExamGroup ||
  mongoose.model("ExamGroup", ExamGroupSchema);