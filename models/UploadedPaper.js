const mongoose = require("mongoose");

const UploadedPaperSchema = new mongoose.Schema(
  {
    class: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    pdfUrl: { type: String, required: true },
    groupCode: { type: String, required: true, index: true },
  },
  { collection: "uploaded_papers", timestamps: true },
);

UploadedPaperSchema.index(
  { class: 1, subject: 1, groupCode: 1 },
  { unique: true },
);

module.exports = mongoose.model("UploadedPaper", UploadedPaperSchema);