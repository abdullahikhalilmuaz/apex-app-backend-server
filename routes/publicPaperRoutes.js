const express = require("express");
const multer = require("multer");
const router = express.Router();
const ctrl = require("../models/publicPaperController");
const Exam = require("../models/Exam");
const Student = require("../models/Student");

// Multer — memory storage, PDFs only, 20MB cap
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files are allowed"));
  },
});

// ─── PUBLIC READS (no auth) ────────────────────────────
router.get("/group/:code", ctrl.getGroupWithPapers);

router.get("/exam/:id", async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id).lean();
    if (!exam) return res.status(404).json({ error: "Not found" });
    res.json(exam);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/all-exams", async (req, res) => {
  const exams = await Exam.find({}).lean();
  res.json(exams);
});

router.get("/students/:className", async (req, res) => {
  const students = await Student.find({
    class: req.params.className,
    isActive: true,
  })
    .select("firstName middleName lastName")
    .lean();
  res.json(students);
});

// ─── ADMIN (no auth, hidden by secret path) ────────────
router.post("/upload", upload.single("file"), ctrl.uploadPdf);
router.post("/exam-groups", ctrl.createGroup);
router.get("/exam-groups", ctrl.listGroups);
router.post("/", ctrl.addPaper);
router.get("/", ctrl.listPapers);
router.delete("/", ctrl.deletePaper);

module.exports = router;
