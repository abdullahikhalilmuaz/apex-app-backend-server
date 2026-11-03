const Student = require("../models/Student");

// 1. NEW: Function to find the highest number and add 1
async function getNextAdmissionNumber() {
  const year = new Date().getFullYear().toString().slice(-2); // e.g., "26"

  // Find the student with the highest admission number for this year
  const lastStudent = await Student.findOne({
    admissionNumber: new RegExp(`^AGA/KT/${year}/`),
  })
    .sort({ admissionNumber: -1 })
    .exec();

  let nextNum = 1;

  if (lastStudent && lastStudent.admissionNumber) {
    const parts = lastStudent.admissionNumber.split("/");
    const lastNumStr = parts[parts.length - 1];
    const lastNumInt = parseInt(lastNumStr, 10);
    if (!isNaN(lastNumInt)) {
      nextNum = lastNumInt + 1;
    }
  }

  return `AGA/KT/${year}/${String(nextNum).padStart(4, "0")}`;
}

// 2. Fallback for any old student who somehow missed the migration
function ensureAdmissionNumber(student) {
  if (student.admissionNumber) return student.admissionNumber;
  return `AGA/KT/26/PENDING`;
}

function attachAdmission(s) {
  const obj = s.toObject ? s.toObject() : s;
  obj.admissionNumber = ensureAdmissionNumber(obj);
  return obj;
}

// POST /api/app/students
exports.createStudent = async (req, res) => {
  try {
    if (req.user.role !== "teacher" && req.user.role !== "headmaster") {
      return res
        .status(403)
        .json({ error: "Only teachers and headmasters can add students" });
    }
    const {
      firstName,
      middleName,
      lastName,
      class: className,
      gender,
      dateOfBirth,
      guardianName,
      guardianPhone,
    } = req.body;
    if (!firstName || !lastName || !className) {
      return res
        .status(400)
        .json({ error: "firstName, lastName, class required" });
    }

    const student = new Student({
      firstName,
      middleName: middleName || "",
      lastName,
      class: className,
      gender,
      dateOfBirth,
      guardianName,
      guardianPhone,
      createdBy: req.user.id,
    });

    // 3. NEW: Generate the sequential number BEFORE saving
    student.admissionNumber = await getNextAdmissionNumber();

    // 4. Save once
    await student.save();

    res.status(201).json({ message: "Student created", student });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/app/students/all — every student (headmaster & teacher)
exports.getAllStudents = async (req, res) => {
  try {
    if (req.user.role !== "headmaster" && req.user.role !== "teacher") {
      return res.status(403).json({ error: "Not allowed" });
    }
    const students = await Student.find({ isActive: true })
      .sort({ class: 1, firstName: 1 })
      .select(
        "firstName middleName lastName class gender admissionNumber createdAt",
      );
    res.json(students.map(attachAdmission));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/app/students/class/:className
exports.getStudentsByClass = async (req, res) => {
  try {
    const students = await Student.find({
      class: req.params.className,
      isActive: true,
    }).sort({ firstName: 1 });
    res.json(students.map(attachAdmission));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/app/students/search?q=query
exports.searchStudents = async (req, res) => {
  try {
    const q = (req.query.q || "").trim();
    if (q.length < 2) return res.json([]);

    const regex = new RegExp(q, "i");
    const students = await Student.find({
      isActive: true,
      $or: [{ firstName: regex }, { middleName: regex }, { lastName: regex }],
    })
      .limit(20)
      .select(
        "firstName middleName lastName class gender admissionNumber createdAt",
      );

    const sorted = students.sort((a, b) => {
      const aStarts = a.firstName.toLowerCase().startsWith(q.toLowerCase())
        ? 0
        : 1;
      const bStarts = b.firstName.toLowerCase().startsWith(q.toLowerCase())
        ? 0
        : 1;
      return aStarts - bStarts;
    });

    res.json(sorted.map(attachAdmission));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/app/students/:id
exports.getStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ error: "Student not found" });
    res.json(attachAdmission(student));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/app/students/:id
exports.updateStudent = async (req, res) => {
  try {
    if (req.user.role !== "teacher" && req.user.role !== "headmaster") {
      return res
        .status(403)
        .json({ error: "Only teachers and headmasters can update" });
    }
    const student = await Student.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!student) return res.status(404).json({ error: "Student not found" });
    res.json({ message: "Student updated", student: attachAdmission(student) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/app/students/:id
exports.deleteStudent = async (req, res) => {
  try {
    if (req.user.role !== "teacher" && req.user.role !== "headmaster") {
      return res.status(403).json({ error: "Only teachers and headmasters" });
    }
    await Student.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: "Student deactivated" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
