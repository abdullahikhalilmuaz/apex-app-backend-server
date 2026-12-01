const express = require("express");
const multer = require("multer");
const router = express.Router();
const ctrl = require("../models/publicPaperController");
const Exam = require("../models/Exam");
const Student = require("../models/Student");
const Result = require("../models/Result");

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

// ─── RESULTS ROUTES ────────────────────────────────────

// 1. Fetch ALL students and merge with results (so nobody is missing)
router.get("/results/:className", async (req, res) => {
  try {
    const { term, session } = req.query;
    if (!term || !session)
      return res.status(400).json({ error: "term and session required" });

    // Get ALL active students in this class
    const students = await Student.find({
      class: req.params.className,
      isActive: true,
    }).sort({ firstName: 1 });

    // Get all existing results for this class/term/session
    const results = await Result.find({
      class: req.params.className,
      term: term,
      session: session,
    });

    // Merge them together
    const merged = students.map((student) => {
      const result = results.find(
        (r) => String(r.studentId) === String(student._id),
      );
      return result
        ? { ...result.toObject(), studentId: student }
        : {
            studentId: student,
            subjects: [],
            totalScore: 0,
            average: 0,
            position: "-",
            outOf: students.length,
          };
    });

    res.json(merged);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Fetch a single student's result (returns empty skeleton if none exists)
router.get("/results/student/:id", async (req, res) => {
  try {
    const { term, session } = req.query;
    if (!term || !session)
      return res.status(400).json({ error: "term and session required" });

    const result = await Result.findOne({
      studentId: req.params.id,
      term: term,
      session: session,
    }).populate("studentId", "firstName middleName lastName class");

    if (!result) {
      // Return empty skeleton so the edit page doesn't crash
      return res.json({
        studentId: req.params.id,
        term,
        session,
        subjects: [],
        totalScore: 0,
        average: 0,
        position: "-",
      });
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Public route to UPDATE a result and re-rank the class
router.post("/results/update", async (req, res) => {
  try {
    const { studentId, class: className, term, session, subjects } = req.body;

    // Calculate total and average
    let totalScore = 0;
    const computedSubjects = subjects.map((s) => {
      const total = (s.ca1 || 0) + (s.ca2 || 0) + (s.ca3 || 0) + (s.exam || 0);
      totalScore += total;
      let grade = "F";
      if (total >= 70) grade = "A";
      else if (total >= 60) grade = "B";
      else if (total >= 50) grade = "C";
      else if (total >= 40) grade = "D";

      return { ...s, total, grade };
    });

    const average =
      computedSubjects.length > 0 ? totalScore / computedSubjects.length : 0;

    // Save or update the result
    const updated = await Result.findOneAndUpdate(
      { studentId, term, session },
      {
        studentId,
        class: className,
        term,
        session,
        subjects: computedSubjects,
        totalScore,
        average: Math.round(average * 100) / 100,
      },
      { upsert: true, new: true },
    );

    // Recalculate positions for the entire class with Dense Ranking (1st, 1st, 2nd, 2nd, 3rd...)
    const allClassResults = await Result.find({
      class: className,
      term,
      session,
    }).sort({ totalScore: -1 });

    let currentPosition = 1;
    let previousScore = null;

    for (let i = 0; i < allClassResults.length; i++) {
      const currentResult = allClassResults[i];

      // If the score is different from the previous student, increase the position by exactly 1
      if (previousScore !== null && currentResult.totalScore !== previousScore) {
        currentPosition++;
      }
      
      // Assign the position (ties will keep the same position)
      currentResult.position = currentPosition;
      currentResult.outOf = allClassResults.length;
      
      // Save previous score for the next loop iteration
      previousScore = currentResult.totalScore;
      
      await currentResult.save();
    }

    res.json({ message: "Result saved successfully", result: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ADMIN (no auth, hidden by secret path) ────────────
router.post("/upload", upload.single("file"), ctrl.uploadPdf);
router.post("/exam-groups", ctrl.createGroup);
router.get("/exam-groups", ctrl.listGroups);
router.post("/", ctrl.addPaper);
router.get("/", ctrl.listPapers);
router.delete("/", ctrl.deletePaper);

module.exports = router;