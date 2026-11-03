const ExamGroup = require("../models/ExamGroup");
const UploadedPaper = require("../models/UploadedPaper");
const { uploadBuffer } = require("../lib/cloudinary");

// ─── EXAM GROUPS ────────────────────────────────────────
exports.createGroup = async (req, res) => {
  try {
    const { code, label, term, session } = req.body;
    if (!code || !term || !session)
      return res.status(400).json({ error: "code, term, session required" });
    const group = await ExamGroup.findOneAndUpdate(
      { code },
      { code, label, term, session, isActive: true },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    res.json({ message: "Saved", group });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listGroups = async (req, res) => {
  try {
    const groups = await ExamGroup.find().sort({ createdAt: -1 });
    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── PAPERS ─────────────────────────────────────────────
exports.addPaper = async (req, res) => {
  try {
    const { class: cls, subject, pdfUrl, groupCode } = req.body;
    if (!cls || !subject || !pdfUrl || !groupCode)
      return res.status(400).json({ error: "Missing fields" });
    const paper = await UploadedPaper.findOneAndUpdate(
      { class: cls, subject, groupCode },
      { class: cls, subject, pdfUrl, groupCode },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    res.json({ message: "Saved", paper });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listPapers = async (req, res) => {
  try {
    const query = {};
    if (req.query.groupCode) query.groupCode = req.query.groupCode;
    const papers = await UploadedPaper.find(query).sort({
      class: 1,
      subject: 1,
    });
    res.json(papers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deletePaper = async (req, res) => {
  try {
    if (!req.query.id) return res.status(400).json({ error: "id required" });
    await UploadedPaper.findByIdAndDelete(req.query.id);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── PUBLIC VIEW ────────────────────────────────────────
exports.getGroupWithPapers = async (req, res) => {
  try {
    const group = await ExamGroup.findOne({
      code: req.params.code,
      isActive: true,
    });
    if (!group) return res.status(404).json({ error: "Not found" });

    const papers = await UploadedPaper.find({ groupCode: req.params.code })
      .sort({ class: 1, subject: 1 })
      .lean();

    res.json({ group, papers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── PDF UPLOAD ─────────────────────────────────────────
exports.uploadPdf = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const folder = req.query.folder || "apex/papers";
    const publicId = req.query.publicId || undefined;

    const result = await uploadBuffer(req.file.buffer, {
      folder,
      publicId,
      resourceType: "raw", // critical for PDFs
    });

    res.json(result);
  } catch (err) {
    console.error("uploadPdf error:", err);
    res.status(500).json({ error: err.message });
  }
};
