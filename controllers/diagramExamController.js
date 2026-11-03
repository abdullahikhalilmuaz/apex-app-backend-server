const DiagramExam = require("../models/DiagramExam");
const { uploadBuffer, deleteAsset } = require("../lib/cloudinary");

// ──────────────────────────────────────────────────────────────
// POST /api/app/diagram-exams  — create or upsert
// ──────────────────────────────────────────────────────────────
exports.saveExam = async (req, res) => {
  try {
    if (req.user.role !== "teacher" && req.user.role !== "headmaster") {
      return res.status(403).json({ error: "Not allowed" });
    }

    const {
      title,
      class: className,
      subject,
      term,
      session,
      duration,
      totalMarks,
      instructions,
      objectives,
      essays,
      submit,
    } = req.body;

    if (!className || !subject || !term || !session) {
      return res
        .status(400)
        .json({ error: "class, subject, term, session required" });
    }

    const existing = await DiagramExam.findOne({
      class: className,
      subject,
      term,
      session,
    });

    if (existing && String(existing.teacherId) !== String(req.user.id)) {
      return res.status(403).json({ error: "Another teacher owns this exam" });
    }

    const payload = {
      title: title || `${subject} — ${term} Term Examination`,
      class: className,
      subject,
      term,
      session,
      duration: duration || "1 hour",
      totalMarks: totalMarks || 100,
      instructions: instructions || "",
      objectives: objectives || [],
      essays: essays || [],
      teacherId: req.user.id,
      teacherName: req.user.name || "Teacher",
      status: submit ? "submitted" : existing?.status || "draft",
      submittedAt: submit ? new Date() : existing?.submittedAt,
    };

    const exam = await DiagramExam.findOneAndUpdate(
      { class: className, subject, term, session },
      payload,
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    res.json({ message: "Diagram exam saved", exam });
  } catch (err) {
    console.error("saveDiagramExam error:", err);
    res.status(500).json({ error: err.message });
  }
};

// ──────────────────────────────────────────────────────────────
// GET /api/app/diagram-exams/teacher
// ──────────────────────────────────────────────────────────────
exports.getTeacherExams = async (req, res) => {
  try {
    const exams = await DiagramExam.find({ teacherId: req.user.id })
      .sort({ updatedAt: -1 })
      .select(
        "title class subject term session status totalMarks duration updatedAt objectives essays",
      );
    res.json(exams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ──────────────────────────────────────────────────────────────
// GET /api/app/diagram-exams/class/:className
// ──────────────────────────────────────────────────────────────
exports.getClassExams = async (req, res) => {
  try {
    const exams = await DiagramExam.find({
      class: req.params.className,
      status: { $in: ["submitted", "reviewed"] },
    }).sort({ subject: 1 });
    res.json(exams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ──────────────────────────────────────────────────────────────
// GET /api/app/diagram-exams/:id
// ──────────────────────────────────────────────────────────────
exports.getExam = async (req, res) => {
  try {
    const exam = await DiagramExam.findById(req.params.id);
    if (!exam) return res.status(404).json({ error: "Exam not found" });

    if (req.user.role === "teacher") {
      if (String(exam.teacherId) !== String(req.user.id)) {
        return res.status(403).json({ error: "Not your exam" });
      }
    } else if (req.user.role !== "headmaster") {
      return res.status(403).json({ error: "Not allowed" });
    }

    res.json(exam);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ──────────────────────────────────────────────────────────────
// DELETE /api/app/diagram-exams/:id
// ──────────────────────────────────────────────────────────────
exports.deleteExam = async (req, res) => {
  try {
    if (req.user.role !== "teacher") {
      return res.status(403).json({ error: "Only teachers can delete" });
    }
    const exam = await DiagramExam.findById(req.params.id);
    if (!exam) return res.status(404).json({ error: "Not found" });
    if (String(exam.teacherId) !== String(req.user.id)) {
      return res.status(403).json({ error: "Not your exam" });
    }

    // Best-effort delete Cloudinary assets used in this exam
    const imageBlocks = [
      ...(exam.objectives || []).flatMap((o) => o.blocks || []),
      ...(exam.essays || []).flatMap((e) => e.blocks || []),
    ].filter((b) => b.type === "image" && b.content.includes("cloudinary.com"));

    // Only attempt if you stored publicId somewhere — else skip.
    // (Optional: parse publicId from URL if you need.)

    await DiagramExam.findByIdAndDelete(req.params.id);
    res.json({ message: "Diagram exam deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ──────────────────────────────────────────────────────────────
// POST /api/app/diagram-exams/:id/submit
// ──────────────────────────────────────────────────────────────
exports.submitExam = async (req, res) => {
  try {
    if (req.user.role !== "teacher") {
      return res.status(403).json({ error: "Only teachers can submit" });
    }
    const exam = await DiagramExam.findById(req.params.id);
    if (!exam) return res.status(404).json({ error: "Not found" });
    if (String(exam.teacherId) !== String(req.user.id)) {
      return res.status(403).json({ error: "Not your exam" });
    }
    exam.status = "submitted";
    exam.submittedAt = new Date();
    await exam.save();
    res.json({ message: "Submitted for review", exam });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ──────────────────────────────────────────────────────────────
// POST /api/app/diagram-exams/upload
// multipart/form-data — field name: "file"
// Query: ?folder=apex/diagrams/primary5/qr&publicId=q1
// Returns: { url, publicId, width, height }
// ──────────────────────────────────────────────────────────────
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const folder = req.query.folder || "apex/diagrams";
    const publicId = req.query.publicId || undefined;

    const result = await uploadBuffer(req.file.buffer, { folder, publicId });
    res.json(result);
  } catch (err) {
    console.error("uploadImage error:", err);
    res.status(500).json({ error: err.message });
  }
};

// ──────────────────────────────────────────────────────────────
// DELETE /api/app/diagram-exams/asset/:publicId
// publicId must be URL-encoded (slashes become %2F)
// ──────────────────────────────────────────────────────────────
exports.deleteImage = async (req, res) => {
  try {
    if (req.user.role !== "teacher" && req.user.role !== "headmaster") {
      return res.status(403).json({ error: "Not allowed" });
    }
    const publicId = decodeURIComponent(req.params.publicId);
    await deleteAsset(publicId);
    res.json({ message: "Deleted", publicId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
