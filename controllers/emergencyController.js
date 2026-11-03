const Exam = require("../models/Exam");

// POST /api/app/emergency/exam
// Headmaster-only: create an exam for any class, under any teacher's name
exports.emergencyCreateExam = async (req, res) => {
  try {
    if (req.user.role !== "headmaster") {
      return res
        .status(403)
        .json({ error: "Only headmaster can use the emergency route" });
    }

    const {
      class: className,
      subject,
      term,
      session,
      teacherId,
      teacherName,
      title,
      duration,
      totalMarks,
      instructions,
      objectives,
      essays,
      fillBlanks,
      submit,
    } = req.body;

    if (!className || !subject || !term || !session) {
      return res
        .status(400)
        .json({ error: "class, subject, term, session required" });
    }

    if (!teacherName) {
      return res
        .status(400)
        .json({
          error: "teacherName required (e.g. 'Mr. Ahmed — Arabic Teacher')",
        });
    }

    const payload = {
      title: title || `${subject} — ${term} Term Examination`,
      class: className,
      subject,
      term,
      session,
      duration: duration || "2 hours",
      totalMarks: totalMarks || 100,
      instructions: instructions || "",
      objectives: Array.isArray(objectives) ? objectives : [],
      essays: Array.isArray(essays) ? essays : [],
      fillBlanks: Array.isArray(fillBlanks) ? fillBlanks : [],
      teacherId: teacherId || req.user.id, // fallback to HM's id if no teacher id
      teacherName,
      status: submit ? "submitted" : "draft",
      updatedAt: new Date(),
    };

    if (submit) {
      payload.submittedAt = new Date();
    }

    // Upsert: if an exam already exists for this class+subject+term+session,
    // it will be overwritten (emergency authority).
    const exam = await Exam.findOneAndUpdate(
      { class: className, subject, term, session },
      payload,
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    res.status(201).json({ message: "Emergency exam saved", exam });
  } catch (err) {
    console.error("emergencyCreateExam error:", err);
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/app/emergency/exam/:id
// Headmaster-only cleanup
exports.emergencyDeleteExam = async (req, res) => {
  try {
    if (req.user.role !== "headmaster") {
      return res
        .status(403)
        .json({ error: "Only headmaster can delete emergency exams" });
    }
    const exam = await Exam.findByIdAndDelete(req.params.id);
    if (!exam) return res.status(404).json({ error: "Exam not found" });
    res.json({ message: "Emergency exam deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/app/emergency/exam?class=Primary 3
// Headmaster-only: list all exams (optionally filtered by class)
exports.emergencyListExams = async (req, res) => {
  try {
    if (req.user.role !== "headmaster") {
      return res
        .status(403)
        .json({ error: "Only headmaster can list emergency exams" });
    }
    const { class: className } = req.query;
    const query = className ? { class: className } : {};
    const exams = await Exam.find(query).sort({ updatedAt: -1 });
    res.json(exams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
