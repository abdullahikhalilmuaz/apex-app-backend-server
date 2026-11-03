const express = require("express");
const multer = require("multer");
const router = express.Router();
const auth = require("../middleware/auth");
const ctrl = require("../controllers/diagramExamController");

// In-memory upload — buffers go straight to Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB cap
  fileFilter: (req, file, cb) => {
    if (/^image\/(png|jpe?g|svg\+xml|webp|gif)$/.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

// Upload / asset routes (declare BEFORE /:id so they don't clash)
router.post("/upload", auth, upload.single("file"), ctrl.uploadImage);
router.delete("/asset/:publicId", auth, ctrl.deleteImage);

// Standard CRUD
router.post("/", auth, ctrl.saveExam);
router.get("/teacher", auth, ctrl.getTeacherExams);
router.get("/class/:className", auth, ctrl.getClassExams);
router.get("/:id", auth, ctrl.getExam);
router.delete("/:id", auth, ctrl.deleteExam);
router.post("/:id/submit", auth, ctrl.submitExam);

module.exports = router;
