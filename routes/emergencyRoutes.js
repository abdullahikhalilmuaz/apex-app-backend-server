const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const ctrl = require("../controllers/emergencyController");

router.post("/exam", auth, ctrl.emergencyCreateExam);
router.get("/exam", auth, ctrl.emergencyListExams);
router.delete("/exam/:id", auth, ctrl.emergencyDeleteExam);

module.exports = router;