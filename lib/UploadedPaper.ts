import mongoose from "mongoose";

const UploadedPaperSchema = new mongoose.Schema(
  {
    class: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    pdfUrl: { type: String, required: true },
    cloudinaryId: { type: String, default: "" },
    groupCode: { type: String, required: true, index: true },  // links to ExamGroup.code
  },
  { collection: "uploaded_papers", timestamps: true },
);

UploadedPaperSchema.index(
  { class: 1, subject: 1, groupCode: 1 },
  { unique: true },
);

export default mongoose.models.UploadedPaper ||
  mongoose.model("UploadedPaper", UploadedPaperSchema);