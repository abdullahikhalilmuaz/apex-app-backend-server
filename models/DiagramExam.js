const mongoose = require("mongoose");

const DiagramBlockSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["image", "svg", "mermaid", "latex", "html", "text"],
      required: true,
    },
    content: { type: String, required: true },
    alt: { type: String, default: "" },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
  },
  { _id: false },
);

const DiagramObjectiveSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true },
    question: { type: String, default: "" },
    blocks: { type: [DiagramBlockSchema], default: [] },
    options: { type: [String], default: ["", "", "", ""] },
    correct: { type: String, default: "" },
  },
  { _id: false },
);

const DiagramExamSchema = new mongoose.Schema(
  {
    title: { type: String, default: "" },
    class: { type: String, required: true, index: true },
    subject: {
      type: String,
      required: true,
      enum: ["Mathematics", "Quantitative Reasoning", "Basic Science"],
    },
    term: {
      type: String,
      enum: ["First", "Second", "Third"],
      required: true,
    },
    session: { type: String, required: true },
    duration: { type: String, default: "1 hour" },
    totalMarks: { type: Number, default: 100 },
    instructions: { type: String, default: "" },

    objectives: { type: [DiagramObjectiveSchema], default: [] },
    essays: { type: [DiagramObjectiveSchema], default: [] },

    status: {
      type: String,
      enum: ["draft", "submitted", "reviewed"],
      default: "draft",
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },
    teacherName: String,
    submittedAt: Date,
  },
  { collection: "diagram_exams", timestamps: true },
);

DiagramExamSchema.index({ class: 1, term: 1, session: 1 });
DiagramExamSchema.index({ teacherId: 1 });
DiagramExamSchema.index(
  { class: 1, subject: 1, term: 1, session: 1 },
  { unique: true },
);

module.exports = mongoose.model("DiagramExam", DiagramExamSchema);